// POST /api/login  { email, password, claimId? }
import { kv } from '@vercel/kv';
import { normEmail, userKey, verifyPassword, setSessionCookie, publicUser } from './_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  try {
    const body = (req.body && typeof req.body === 'object') ? req.body : {};
    const email = normEmail(body.email);
    const password = String(body.password || '');

    const user = await kv.get(userKey(email));
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'identifiants_invalides' });
    }

    // Rattacher un site généré avant connexion, si fourni.
    const claimId = String(body.claimId || '').trim();
    if (claimId) {
      const site = await kv.get(`site:${claimId}`);
      if (site && !site.ownerId) {
        site.ownerId = user.id;
        site.ownerEmail = email;
        await kv.set(`site:${claimId}`, site);
        user.sites = Array.isArray(user.sites) ? user.sites : [];
        if (!user.sites.includes(claimId)) user.sites.push(claimId);
        await kv.set(userKey(email), user);
      }
    }

    setSessionCookie(res, email);
    return res.status(200).json({ user: publicUser(user) });
  } catch (e) {
    console.error('login error:', e);
    return res.status(500).json({ error: 'server_error' });
  }
}
