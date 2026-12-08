// POST /api/generate
// Reçoit le brief du client, demande à Claude de générer son site,
// stocke le résultat et renvoie { id, html } pour l'aperçu.
import Anthropic from '@anthropic-ai/sdk';
import { kv } from '@vercel/kv';
import crypto from 'node:crypto';

const client = new Anthropic(); // lit ANTHROPIC_API_KEY
const MODEL = process.env.GEN_MODEL || 'claude-haiku-5-5';

function buildPrompt(a) {
  const services = String(a.services || '').split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
  return `Tu es un directeur artistique et développeur web d'élite. Tu crées des sites vitrine une-page qui donnent un effet "wow" immédiat et qui convertissent les visiteurs en clients. Génère le site sur-mesure de cette entreprise.

=== BRIEF CLIENT ===
- Activité / métier : ${a.metier}
- Nom de l'entreprise : ${a.nom}
- Accroche (ses mots) : ${a.pitch}
- Prestations : ${services.length ? services.join(' | ') : a.services}
- Clientèle cible : ${a.cible}
- Objectif n°1 du site : ${a.but}
- Ambiance visuelle : ${a.ambiance}
- Couleur d'accent : ${a.couleur}
- Ville / zone : ${a.ville || 'non précisé'}
- Contact : ${a.contact || 'non précisé'}

=== TA MISSION ===
1. ADAPTE TOUT au métier "${a.metier}". N'écris JAMAIS un texte générique passe-partout. Emploie le vocabulaire, les codes et les attentes réels de ce métier. Un visiteur doit sentir que le site a été fait sur-mesure pour CETTE entreprise précise.

2. CHOISIS LES BONNES SECTIONS selon le métier et l'objectif :
   - Restaurant / traiteur / café -> carte avec quelques plats et prix crédibles, horaires, ambiance, bouton "Réserver une table".
   - Artisan / BTP / rénovation -> galerie "Nos réalisations", zone d'intervention, bouton "Devis gratuit", garanties (assurance décennale, matériaux).
   - Coach / bien-être / thérapeute -> présentation humaine, programmes/forfaits avec tarifs, témoignages, bouton "Prendre rendez-vous".
   - Commerce / boutique -> produits phares, horaires, "Où nous trouver" (bloc plan stylé), nouveautés.
   - Services aux pros / freelance / consultant -> expertise, méthode en étapes numérotées, études de cas, FAQ, "Discutons de votre projet".
   - Beauté / coiffure / esthétique -> prestations avec tarifs, galerie avant/après, réservation en ligne.
   Si le métier ne rentre dans aucune case, compose les sections les plus pertinentes pour lui.

3. ADAPTE L'APPEL À L'ACTION PRINCIPAL à l'objectif "${a.but}" :
   - Prendre des rendez-vous -> gros bouton "Prendre rendez-vous" répété + bloc de contact simple.
   - Récupérer des contacts / devis -> un formulaire de contact soigné (nom, email, message) + "Demander un devis gratuit".
   - Être trouvé sur Google -> textes riches mentionnant la ville "${a.ville || ''}" et les mots-clés du métier, + une FAQ (excellent pour le SEO).
   - Montrer mon travail -> une grande galerie visuelle mise très en avant.

=== QUALITÉ DU CONTENU ===
- Invente un contenu crédible, précis et chaleureux : titres accrocheurs, bénéfices CONCRETS pour "${a.cible}". Jamais de "Lorem ipsum", jamais de crochet [à remplir].
- Ajoute 2 à 3 témoignages clients réalistes (prénom + ville + étoiles), 3 à 4 chiffres clés ou arguments de confiance, et une FAQ de 3-4 questions utiles au métier.
- Intègre le contact fourni (${a.contact || "invente un email et un téléphone cohérents avec le nom"}) dans la section contact et le pied de page.

=== QUALITÉ DU DESIGN (niveau studio) ===
- Style demandé : "${a.ambiance}". Couleur d'accent : ${a.couleur} (décline-la en nuances cohérentes, ne colore pas tout).
- Design 2025 haut de gamme, responsive mobile-first : en-tête fixe translucide avec ancres de navigation, héro plein écran avec dégradé subtil utilisant ${a.couleur} + grand titre + sous-titre + 1 CTA principal bien visible, rythme vertical aéré, cartes à coins arrondis et ombres douces, états de survol animés, apparition douce des sections au scroll (en CSS pur), deux polices Google Fonts qui se marient (un titrage marqué + un texte lisible).
- Images : PAS d'URL externes (elles casseraient). Utilise des dégradés, formes, grands émojis élégants ou icônes SVG inline. Les galeries = blocs colorés stylés avec légendes.
- Contrastes accessibles, boutons franchement cliquables, beaucoup d'air.

=== CONTRAINTES TECHNIQUES (IMPÉRATIF) ===
- Réponds UNIQUEMENT avec le code HTML : un document complet commençant par <!doctype html>. AUCUN texte, AUCUN commentaire d'explication, AUCUNE balise markdown avant ou après. Jamais de <thinking>.
- Tout en français. <title> et <meta name="description"> optimisés pour le métier et la ville. Tout le CSS dans une <style> interne. Seule ressource externe autorisée : Google Fonts via <link>.
- Le site doit être immédiatement impressionnant, complet, fini, prêt à mettre en ligne.`;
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
      max_tokens: 16000,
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
