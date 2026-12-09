// POST /api/webhook  (appelé par Stripe, pas par le navigateur)
// Vérifie la signature Stripe et marque le site comme "payé" une fois l'argent reçu.
import Stripe from 'stripe';
import { kv } from '@vercel/kv';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;

// Stripe a besoin du corps BRUT (non parsé) pour vérifier la signature.
export const config = { api: { bodyParser: false } };

async function readRawBody(readable) {
  const chunks = [];
  for await (const chunk of readable) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });

  let event;
  try {
    const raw = await readRawBody(req);
    const sig = req.headers['stripe-signature'];
    event = stripe.webhooks.constructEvent(raw, sig, WEBHOOK_SECRET);
  } catch (e) {
    console.error('webhook signature error:', e?.message);
    return res.status(400).send(`Webhook Error: ${e?.message}`);
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const siteId = session.metadata?.siteId || session.client_reference_id;
      if (siteId) {
        const site = await kv.get(`site:${siteId}`);
        if (site) {
          const plan = session.metadata?.plan || 'essentiel';
          if (plan === 'code') {
            // Achat du code source seul : débloque le téléchargement, ne publie PAS le site.
            site.codeUnlocked = true;
            site.codeUnlockedAt = Date.now();
          } else {
            // En ligne tout inclus (mensuel/annuel) : met le site en ligne.
            site.paid = true;
            site.paidAt = Date.now();
            site.plan = plan;
            site.stripeCustomer = session.customer || null;
            site.stripeSession = session.id;
            // Mapping client Stripe -> site, pour retrouver le site à la résiliation.
            if (session.customer) await kv.set(`cust:${session.customer}`, siteId);
          }
          await kv.set(`site:${siteId}`, site); // plus d'expiration : le site/déblocage reste
        }
      }
    }

    // Résiliation d'abonnement (fin de période) : le site est dépublié.
    if (event.type === 'customer.subscription.deleted') {
      const sub = event.data.object;
      const customer = sub.customer;
      if (customer) {
        const siteId = await kv.get(`cust:${customer}`);
        if (siteId) {
          const site = await kv.get(`site:${siteId}`);
          if (site) {
            site.paid = false;
            site.canceledAt = Date.now();
            await kv.set(`site:${siteId}`, site);
          }
        }
      }
    }

    return res.status(200).json({ received: true });
  } catch (e) {
    console.error('webhook handling error:', e);
    return res.status(500).json({ error: 'server_error' });
  }
}
