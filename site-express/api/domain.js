// /api/domain — recherche + achat automatique d'un nom de domaine (API Vercel Domains).
//   GET  /api/domain?action=search&name=moncommerce.fr   -> { available, price, period }
//   POST /api/domain  { action:"buy", id, name }          -> achète + rattache au projet + mappe le site
//
// Accès : propriétaire du site connecté. L'achat exige un site "en ligne" (abonnement actif).
// Variables d'environnement requises (Vercel > Settings > Environment Variables) :
//   VERCEL_API_TOKEN   (Account Settings > Tokens)   — NE JAMAIS le mettre dans le chat
//   VERCEL_PROJECT_ID  (Project Settings > General)  — l'ID du projet site-express
//   VERCEL_TEAM_ID     (optionnel, si le projet est dans une équipe)
import { kv } from '@vercel/kv';
import { currentUser } from './_lib/auth.js';

const TOKEN = process.env.VERCEL_API_TOKEN;
const PROJECT = process.env.VERCEL_PROJECT_ID;
const TEAM = process.env.VERCEL_TEAM_ID || '';

function normDomain(s) {
  return String(s || '').trim().toLowerCase()
    .replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/\s+/g, '');
}
function validDomain(d) {
  return /^(?=.{3,253}$)([a-z0-9](-?[a-z0-9])*\.)+[a-z]{2,}$/.test(d);
}
function teamQS(extra = '') {
  const q = new URLSearchParams(extra ? Object.fromEntries(new URLSearchParams(extra)) : {});
  if (TEAM) q.set('teamId', TEAM);
  const s = q.toString();
  return s ? `?${s}` : '';
}
async function vget(path) {
  const r = await fetch(`https://api.vercel.com${path}`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  const json = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, json };
}
async function vpost(path, body) {
  const r = await fetch(`https://api.vercel.com${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, json };
}

export default async function handler(req, res) {
  try {
    if (!TOKEN || !PROJECT) {
      return res.status(500).json({ error: 'config_manquante', message: 'VERCEL_API_TOKEN ou VERCEL_PROJECT_ID absent.' });
    }
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: 'non_connecte' });

    // ---------- Recherche (GET) ----------
    if (req.method === 'GET') {
      const name = normDomain(req.query.name);
      if (!validDomain(name)) return res.status(400).json({ error: 'domaine_invalide' });

      const st = await vget(`/v4/domains/status${teamQS(`name=${encodeURIComponent(name)}`)}`);
      if (!st.ok) return res.status(502).json({ error: 'vercel_status', message: st.json?.error?.message || `HTTP ${st.status}` });
      const available = !!st.json?.available;

      let price = null, period = null;
      if (available) {
        const pr = await vget(`/v4/domains/price${teamQS(`name=${encodeURIComponent(name)}&type=new`)}`);
        if (pr.ok) { price = pr.json?.price ?? null; period = pr.json?.period ?? 1; }
      }
      return res.status(200).json({ name, available, price, period });
    }

    // ---------- Achat (POST) ----------
    if (req.method === 'POST') {
      const body = (req.body && typeof req.body === 'object') ? req.body : {};
      const id = String(body.id || '').trim();
      const name = normDomain(body.name);
      if (!id) return res.status(400).json({ error: 'id_manquant' });
      if (!validDomain(name)) return res.status(400).json({ error: 'domaine_invalide' });

      const site = await kv.get(`site:${id}`);
      if (!site) return res.status(404).json({ error: 'site_introuvable' });
      if (site.ownerId !== user.id) return res.status(403).json({ error: 'non_autorise' });
      if (!site.paid) return res.status(402).json({ error: 'abonnement_requis', message: 'Un abonnement actif est nécessaire pour un nom de domaine.' });

      // Déjà pris par un autre site ?
      const existing = await kv.get(`domain:${name}`);
      if (existing && existing !== id) return res.status(409).json({ error: 'domaine_deja_utilise' });

      // Prix attendu (pour éviter les mauvaises surprises)
      const pr = await vget(`/v4/domains/price${teamQS(`name=${encodeURIComponent(name)}&type=new`)}`);
      const expectedPrice = pr.ok ? pr.json?.price : undefined;

      // 1) Achat du domaine
      const buy = await vpost(`/v5/domains/buy${teamQS()}`, {
        name,
        ...(expectedPrice != null ? { expectedPrice } : {}),
        renew: true,
      });
      if (!buy.ok) {
        return res.status(502).json({ error: 'achat_echoue', message: buy.json?.error?.message || `HTTP ${buy.status}` });
      }

      // 2) Rattachement au projet
      const attach = await vpost(`/v10/projects/${encodeURIComponent(PROJECT)}/domains${teamQS()}`, { name });
      if (!attach.ok && attach.status !== 409) {
        // 409 = déjà rattaché : on continue
        return res.status(502).json({ error: 'rattachement_echoue', message: attach.json?.error?.message || `HTTP ${attach.status}` });
      }

      // 3) Mapping domaine -> site + marquage du site
      await kv.set(`domain:${name}`, id);
      site.customDomain = name;
      site.domainBoughtAt = Date.now();
      await kv.set(`site:${id}`, site);

      return res.status(200).json({ ok: true, domain: name });
    }

    return res.status(405).json({ error: 'method_not_allowed' });
  } catch (e) {
    console.error('domain error:', e);
    return res.status(500).json({ error: 'server_error', message: e?.message });
  }
}
