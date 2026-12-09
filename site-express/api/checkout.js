// POST /api/checkout  { id, plan: "essentiel" | "serenite" }
// Crée une session de paiement Stripe et renvoie l'URL de paiement.
import Stripe from 'stripe';
import { kv } from '@vercel/kv';
import { currentUser } from './_lib/auth.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  try {
    const { id, plan, action } = (req.body && typeof req.body === 'object') ? req.body : {};
    if (!id) return res.status(400).json({ error: 'missing_id' });

    const site = await kv.get(`site:${id}`);
    if (!site) return res.status(404).json({ error: 'site_not_found' });

    const base = process.env.PUBLIC_BASE_URL || `https://${req.headers.host}`;

    // ---- Gérer / résilier l'abonnement : portail client Stripe (propriétaire only) ----
    if (action === 'portal') {
      const user = await currentUser(req);
      if (!user || site.ownerId !== user.id) return res.status(403).json({ error: 'non_autorise' });
      if (!site.stripeCustomer) return res.status(400).json({ error: 'pas_abonnement' });
      const portal = await stripe.billingPortal.sessions.create({
        customer: site.stripeCustomer,
        return_url: `${base}/app`,
      });
      return res.status(200).json({ url: portal.url });
    }
    const nom = (site.answers && site.answers.nom) ? String(site.answers.nom).slice(0, 80) : 'votre site';

    let sessionParams;
    if (plan === 'code') {
      // Code à emporter — paiement unique 79€ (le client héberge lui-même)
      sessionParams = {
        mode: 'payment',
        line_items: [{
          price_data: {
            currency: 'eur',
            product_data: { name: `Site Express — Code à emporter (${nom})` },
            unit_amount: 7900,
          },
          quantity: 1,
        }],
      };
    } else if (plan === 'annuel') {
      // En ligne tout inclus — abonnement annuel 290€/an (2 mois offerts)
      sessionParams = {
        mode: 'subscription',
        line_items: [{
          price_data: {
            currency: 'eur',
            product_data: { name: `Site Express — En ligne tout inclus, annuel (${nom})` },
            recurring: { interval: 'year' },
            unit_amount: 29000,
          },
          quantity: 1,
        }],
      };
    } else {
      // En ligne tout inclus — abonnement mensuel 29€/mois (plan par défaut)
      sessionParams = {
        mode: 'subscription',
        line_items: [{
          price_data: {
            currency: 'eur',
            product_data: { name: `Site Express — En ligne tout inclus, mensuel (${nom})` },
            recurring: { interval: 'month' },
            unit_amount: 2900,
          },
          quantity: 1,
        }],
      };
    }

    const session = await stripe.checkout.sessions.create({
      ...sessionParams,
      metadata: { siteId: id, plan: plan || 'essentiel' },
      client_reference_id: id,
      success_url: `${base}/success.html?id=${encodeURIComponent(id)}`,
      cancel_url: `${base}/?canceled=1`,
      locale: 'fr',
      allow_promotion_codes: true,
    });

    return res.status(200).json({ url: session.url });
  } catch (e) {
    console.error('checkout error:', e);
    return res.status(500).json({ error: 'server_error', message: e?.message });
  }
}
