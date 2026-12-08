// Edge Middleware : aiguille les visiteurs arrivant par un domaine personnalisé
// (ex: boulangerie-danielle.fr) vers le site du client correspondant.
// Les domaines principaux et les previews Vercel gardent le comportement normal (landing).
import { next, rewrite } from '@vercel/edge';

export const config = { matcher: '/' };

// Domaines "maison" qui doivent afficher la landing page, pas un site client.
const MAIN_HOSTS = new Set([
  'site-express-pro.vercel.app',
  'localhost:3000',
]);

export default function middleware(request) {
  const host = (request.headers.get('host') || '').toLowerCase();
  if (!host || MAIN_HOSTS.has(host) || host.endsWith('.vercel.app')) {
    return next();
  }
  // Domaine personnalisé d'un client -> on sert son site.
  const url = new URL(request.url);
  url.pathname = '/api/site';
  url.searchParams.set('host', host);
  return rewrite(url);
}
