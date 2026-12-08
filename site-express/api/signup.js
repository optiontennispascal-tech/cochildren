// POST /api/signup  { email, password, claimId? }
// Crée un compte, rattache un éventuel site généré avant inscription, ouvre la session.
import crypto from 'node:crypto';
import { kv } from '@vercel/kv';
import { normEmail, validEmail, userKey, hashPassword, setSessionCookie, publicUser } from './_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  try {
    const body = (req.body && typeof req.body === 'object') ? req.body : {};
    const email = normEmail(body.email);
    const password = String(body.password || '');
    if (!validEmail(email)) return res.status(400).json({ error: 'email_invalide' });
    if (password.length < 6) return res.status(400).json({ error: 'mot_de_passe_court' });

    const existing = await kv.get(userKey(email));
    if (existing) return res.status(409).json({ error: 'compte_existe' });

    const user = {
      id: crypto.randomBytes(9).toString('base64url'),
      email,
      passwordHash: hashPassword(password),
      createdAt: Date.now(),
      sites: [],
    };

    // Rattacher un site généré avant la création du compte.
    const claimId = String(body.claimId || '').trim();
    if (claimId) {
      const site = await kv.get(`site:${claimId}`);
      if (site && !site.ownerId) {
        site.ownerId = user.id;
        site.ownerEmail = email;
        await kv.set(`site:${claimId}`, site);
        user.sites.push(claimId);
      }
    }

    await kv.set(userKey(email), user);
    setSessionCookie(res, email);
    return res.status(200).json({ user: publicUser(user) });
  } catch (e) {
    console.error('signup error:', e);
    return res.status(500).json({ error: 'server_error' });
  }
}
