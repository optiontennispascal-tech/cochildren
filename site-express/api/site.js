// GET /s/:id  (réécrit vers /api/site?id=:id)
// Sert le site du client EN LIGNE — uniquement s'il a payé. Sinon, page de paiement.
import { kv } from '@vercel/kv';

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export default async function handler(req, res) {
  let id = req.query.id;
  // Accès par domaine personnalisé : on retrouve le site via le mapping domain:<host>.
  if (!id && req.query.host) {
    const host = String(req.query.host).trim().toLowerCase();
    id = await kv.get(`domain:${host}`);
  }
  if (!id) return res.status(400).send('Identifiant manquant.');

  const site = await kv.get(`site:${id}`);
  if (!site) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(404).send('<!doctype html><meta charset="utf-8"><title>Introuvable</title><p style="font-family:sans-serif;padding:40px">Ce site n\'existe pas ou a expiré.</p>');
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  if (site.paid) {
    // Site payé : on le sert tel quel, en ligne.
    return res.status(200).send(site.html);
  }

  // Pas encore payé : page d'invitation au paiement (le site n'est pas servi).
  const base = process.env.PUBLIC_BASE_URL || `https://${req.headers.host}`;
  const nom = escapeHtml(site.answers?.nom || 'votre site');
  return res.status(402).send(`<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Mise en ligne — ${nom}</title>
<style>body{font-family:system-ui,sans-serif;background:#faf7ff;color:#1a1430;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px}
.c{max-width:460px;background:#fff;border:1px solid #ece6f6;border-radius:22px;padding:34px;box-shadow:0 18px 50px -24px rgba(60,20,120,.4)}
h1{font-size:24px;margin:0 0 10px}p{color:#6a6382}
a{display:inline-block;margin-top:18px;background:linear-gradient(120deg,#7b4dff,#ff4d8d);color:#fff;text-decoration:none;font-weight:700;padding:14px 24px;border-radius:13px}</style>
</head><body><div class="c">
<div style="font-size:40px">🔒</div>
<h1>Le site de ${nom} est prêt</h1>
<p>Il sera mis en ligne à cette adresse dès la validation du paiement.</p>
<a href="${base}/">Finaliser la mise en ligne</a>
</div></body></html>`);
}
