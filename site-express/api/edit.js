// POST /api/edit  { id, instruction }
// Le client (connecté et propriétaire) décrit une modif en langage naturel ;
// l'IA renvoie le site complet modifié. On conserve paid / propriétaire.
import Anthropic from '@anthropic-ai/sdk';
import { kv } from '@vercel/kv';
import { currentUser } from './_lib/auth.js';

const client = new Anthropic();
const MODEL = process.env.GEN_MODEL || 'claude-haiku-5-5';

function stripFences(t) {
  let x = (t || '').trim();
  x = x.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '');
  const lower = x.toLowerCase();
  const k = lower.indexOf('<!doctype') >= 0 ? lower.indexOf('<!doctype')
          : (lower.indexOf('<html') >= 0 ? lower.indexOf('<html') : 0);
  if (k > 0) x = x.slice(k);
  return x;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  try {
    const user = await currentUser(req);
    if (!user) return res.status(401).json({ error: 'non_connecte' });

    const body = (req.body && typeof req.body === 'object') ? req.body : {};
    const id = String(body.id || '').trim();
    const instruction = String(body.instruction || '').trim();
    if (!id || !instruction) return res.status(400).json({ error: 'champ_manquant' });
    if (instruction.length > 2000) return res.status(400).json({ error: 'instruction_trop_longue' });

    const site = await kv.get(`site:${id}`);
    if (!site) return res.status(404).json({ error: 'site_introuvable' });
    if (site.ownerId !== user.id) return res.status(403).json({ error: 'non_autorise' });

    const prompt = `Tu es un développeur web expert. Voici le code HTML COMPLET d'un site vitrine une-page. Applique UNIQUEMENT la modification demandée par le client, sans rien casser d'autre : conserve le style, la structure, les autres textes et la mise en page.

MODIFICATION DEMANDÉE PAR LE CLIENT :
"${instruction}"

RÈGLES :
- Réponds UNIQUEMENT avec le nouveau code HTML complet, commençant par <!doctype html>. Aucun texte, aucun commentaire, aucune balise markdown avant ou après, jamais de <thinking>.
- Garde tout en français, tout le CSS en interne, aucune ressource externe (sauf Google Fonts déjà présent).
- Applique la demande de façon crédible et soignée. Si la demande est vague, fais le choix le plus raisonnable.

CODE ACTUEL DU SITE :
${site.html}`;

    const apiReq = {
      model: MODEL,
      max_tokens: 16000,
      messages: [{ role: 'user', content: prompt }],
    };
    if (/haiku/i.test(MODEL)) apiReq.thinking = { type: 'disabled' };
    else apiReq.output_config = { effort: 'low' };
    const msg = await client.messages.create(apiReq);

    const text = (msg.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    const html = stripFences(text);
    if (!html || !/<html|<!doctype/i.test(html)) {
      return res.status(502).json({ error: 'edition_echouee' });
    }

    site.html = html;
    site.updatedAt = Date.now();
    // garde le même ttl si non payé, sinon sans expiration
    if (site.paid) await kv.set(`site:${id}`, site);
    else await kv.set(`site:${id}`, site, { ex: 60 * 60 * 24 * 90 });

    return res.status(200).json({ id, html });
  } catch (e) {
    console.error('edit error:', e);
    const code = e?.status === 429 ? 'rate_limited' : 'server_error';
    return res.status(e?.status === 429 ? 429 : 500).json({ error: code });
  }
}
