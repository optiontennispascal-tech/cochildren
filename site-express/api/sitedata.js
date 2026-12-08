// GET /api/sitedata?id=...  -> { html, paid, nom, metier }  (propriétaire uniquement)
import { kv } from '@vercel/kv';
import { currentUser } from './_lib/auth.js';

export default async function handler(req, res) {
  try {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: 'non_connecte' });
    const id = String(req.query.id || '').trim();
    if (!id) return res.status(400).json({ error: 'id_manquant' });

    const site = await kv.get(`site:${id}`);
    if (!site) return res.status(404).json({ error: 'site_introuvable' });
    if (site.ownerId !== user.id) return res.status(403).json({ error: 'non_autorise' });

    return res.status(200).json({
      id,
      html: site.html,
      paid: !!site.paid,
      codeUnlocked: !!site.codeUnlocked,
      customDomain: site.customDomain || null,
      nom: site.answers?.nom || 'Mon site',
      metier: site.answers?.metier || '',
    });
  } catch (e) {
    console.error('sitedata error:', e);
    return res.status(500).json({ error: 'server_error' });
  }
}
