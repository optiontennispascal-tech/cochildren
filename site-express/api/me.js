// GET /api/me  -> { user, sites:[{id,nom,metier,paid,createdAt}] }
import { kv } from '@vercel/kv';
import { currentUser, publicUser } from './_lib/auth.js';

export default async function handler(req, res) {
  try {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: 'non_connecte' });

    const ids = Array.isArray(user.sites) ? user.sites : [];
    const sites = [];
    for (const id of ids) {
      const s = await kv.get(`site:${id}`);
      if (!s) continue;
      sites.push({
        id,
        nom: s.answers?.nom || 'Mon site',
        metier: s.answers?.metier || '',
        paid: !!s.paid,
        createdAt: s.createdAt || null,
      });
    }
    sites.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return res.status(200).json({ user: publicUser(user), sites });
  } catch (e) {
    console.error('me error:', e);
    return res.status(500).json({ error: 'server_error' });
  }
}
