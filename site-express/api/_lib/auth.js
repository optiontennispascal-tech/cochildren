// Authentification maison, sans dépendance externe.
// - Mots de passe hachés avec scrypt (sel aléatoire par utilisateur).
// - Session via cookie signé HMAC-SHA256 (httpOnly, Secure, SameSite=Lax).
// Les utilisateurs et leurs sites sont stockés dans Vercel KV.
import crypto from 'node:crypto';
import { kv } from '@vercel/kv';

const SECRET = process.env.SESSION_SECRET || 'dev-insecure-secret-a-changer';
if (!process.env.SESSION_SECRET) {
  console.warn('⚠️ SESSION_SECRET manquant : sessions non sécurisées (défini-le dans Vercel).');
}
const COOKIE = 'se_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 jours

// ---------- Email ----------
export function normEmail(e) {
  return String(e || '').trim().toLowerCase();
}
export function validEmail(e) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail(e));
}
export function userKey(email) {
  return `user:${normEmail(email)}`;
}

// ---------- Mot de passe ----------
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
export function verifyPassword(password, stored) {
  try {
    const [salt, hash] = String(stored || '').split(':');
    if (!salt || !hash) return false;
    const test = crypto.scryptSync(String(password), salt, 64).toString('hex');
    const a = Buffer.from(hash, 'hex');
    const b = Buffer.from(test, 'hex');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch { return false; }
}

// ---------- Session (cookie signé) ----------
function sign(data) {
  return crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
}
export function makeToken(email) {
  const payload = Buffer.from(JSON.stringify({ e: normEmail(email), t: Date.now() })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}
export function readToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (sign(payload) !== sig) return null;
  try {
    const obj = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!obj.e) return null;
    if (Date.now() - (obj.t || 0) > MAX_AGE * 1000) return null;
    return obj.e; // email
  } catch { return null; }
}

// ---------- Cookies ----------
export function setSessionCookie(res, email) {
  const token = makeToken(email);
  res.setHeader('Set-Cookie',
    `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${MAX_AGE}`);
}
export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}
function cookieFromReq(req) {
  const raw = req.headers?.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    if (part.slice(0, i).trim() === COOKIE) return part.slice(i + 1).trim();
  }
  return null;
}

// ---------- Utilisateur courant ----------
export async function currentUser(req) {
  const email = readToken(cookieFromReq(req));
  if (!email) return null;
  const user = await kv.get(userKey(email));
  return user || null;
}

// Renvoie l'utilisateur (sans le hash) pour exposition côté client.
export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}
