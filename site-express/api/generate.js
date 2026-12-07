// POST /api/generate
// Reçoit le brief du client, demande à Claude de générer son site,
// stocke le résultat et renvoie { id, html } pour l'aperçu.
import Anthropic from '@anthropic-ai/sdk';
import { kv } from '@vercel/kv';
import crypto from 'node:crypto';

const client = new Anthropic(); // lit ANTHROPIC_API_KEY
const MODEL = process.env.GEN_MODEL || 'claude-haiku-5-5';

function buildPrompt(a) {
  return `Tu es un développeur web expert. Génère un site web vitrine COMPLET d'une seule page pour cette entreprise.

INFORMATIONS :
- Activité : ${a.metier}
- Nom de l'entreprise : ${a.nom}
- Accroche : ${a.pitch}
- Prestations principales : ${a.services}
- Clientèle cible : ${a.cible}
- Objectif du site : ${a.but}
- Ambiance souhaitée : ${a.ambiance}
- Couleur dominante : ${a.couleur}
- Ville / zone : ${a.ville || 'non précisé'}
- Contact : ${a.contact || 'non précisé'}

EXIGENCES :
- Réponds UNIQUEMENT avec le code HTML, un document complet commençant par <!doctype html>. AUCUN texte avant ou après, AUCUNE balise markdown, aucune balise interne de type <thinking>.
- Tout en français. Tout le CSS dans une balise <style> interne, aucune ressource externe (sauf Google Fonts autorisé via <link>).
- Utilise la couleur dominante ${a.couleur} comme couleur d'accent principale, avec une palette cohérente.
- Sections : en-tête avec le nom et un menu, section héro (grand titre + sous-titre + bouton d'appel à l'action adapté à l'objectif), à propos, prestations (cartes), bénéfices pour la cible, contact avec les coordonnées, pied de page.
- Invente du contenu crédible, chaleureux et professionnel. Aucun "Lorem ipsum", aucun crochet à remplir.
- Design soigné et responsive (mobile d'abord) : belle typographie, espacements généreux, ombres douces, coins arrondis, dégradé léger avec la couleur d'accent. Effet "wow" dès l'ouverture.`;
}

function stripFences(t) {
  let x = (t || '').trim();
  x = x.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '');
  const lower = x.toLowerCase();
  const k = lower.indexOf('<!doctype') >= 0 ? lower.indexOf('<!doctype')
          : (lower.indexOf('<html') >= 0 ? lower.indexOf('<html') : 0);
  if (k > 0) x = x.slice(k);
  return x;
}

const REQUIRED = ['metier', 'nom', 'pitch', 'services', 'cible', 'but', 'ambiance', 'couleur'];

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method_not_allowed' });
  try {
    const answers = (req.body && typeof req.body === 'object') ? req.body.answers || req.body : {};
    for (const k of REQUIRED) {
      if (!answers[k] || String(answers[k]).trim() === '') {
        return res.status(400).json({ error: 'missing_field', field: k });
      }
    }

    const msg = await client.messages.create({
      model: MODEL,
      max_tokens: 8000,
      thinking: { type: 'disabled' },
      messages: [{ role: 'user', content: buildPrompt(answers) }],
    });

    const text = (msg.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    const html = stripFences(text);
    if (!html || !/<html|<!doctype/i.test(html)) {
      return res.status(502).json({ error: 'generation_failed' });
    }

    const id = crypto.randomBytes(9).toString('base64url'); // id court et sûr
    await kv.set(`site:${id}`, { html, answers, paid: false, createdAt: Date.now() },
      { ex: 60 * 60 * 24 * 90 }); // conserve 90 jours tant que non payé

    return res.status(200).json({ id, html });
  } catch (e) {
    console.error('generate error:', e);
    const code = e?.status === 429 ? 'rate_limited' : 'server_error';
    return res.status(e?.status === 429 ? 429 : 500).json({ error: code, message: e?.message });
  }
}
