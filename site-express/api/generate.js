// POST /api/generate
// Reçoit le brief du client, demande à Claude de générer son site,
// stocke le résultat et renvoie { id, html } pour l'aperçu.
import Anthropic from '@anthropic-ai/sdk';
import { kv } from '@vercel/kv';
import crypto from 'node:crypto';
import { currentUser, userKey } from './_lib/auth.js';

const client = new Anthropic(); // lit ANTHROPIC_API_KEY
const MODEL = process.env.GEN_MODEL || 'claude-haiku-5-5';

function buildPrompt(a) {
  const services = String(a.services || '').split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
  const wantPhotos = !String(a.photos || '').toLowerCase().includes('non');
  const wantAnim = !(String(a.animations || '').toLowerCase().includes('non') || String(a.animations || '').toLowerCase().includes('sobre'));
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

=== DIRECTION ARTISTIQUE (niveau d'un vrai site d'agence premium, PAS un rendu "généré par IA") ===
- HÉRO PLEIN ÉCRAN immersif : une grande photo en arrière-plan (pleine largeur, hauteur ~90vh) avec un voile dégradé foncé par-dessus pour la lisibilité, un TITRE très grand et marquant, un sous-titre court, et 1 bouton d'action en forme de pilule. C'est la première impression : elle doit être spectaculaire.
- TYPOGRAPHIE expressive : police de titrage à fort caractère (display/condensée ou serif élégante) + police de texte neutre très lisible (deux Google Fonts). Grands titres (souvent en CAPITALES pour un style fort), interlignage aéré, intitulés de section en petites majuscules espacées.
- BOUTONS en forme de PILULE (très arrondis) ou nets selon le style, toujours soignés, avec transition douce au survol. Contrôles ronds pour les galeries/carrousels.
- COULEUR : base majoritairement NEUTRE, couleur d'accent ${a.couleur} employée avec PARCIMONIE. N'inonde JAMAIS le site de dégradés multicolores (signe n°1 d'un site "généré").
- MISE EN PAGE : alterne sections pleine largeur et rangées image/texte DÉCALÉES (asymétrie). Pas de tout-centré, pas de cartes identiques empilées. Rythme vertical généreux et CONSTANT, séparations discrètes.

- AMBIANCE "${a.ambiance}" — applique une direction FRANCHE :
  • Premium & élégant → fond SOMBRE (noir/charbon), photos immersives en NOIR & BLANC (filtre CSS "filter:grayscale(100%) contrast(1.05)"), grands titres en capitales grasses, accent ${a.couleur} rare (effet néon/doré), boutons pilule à contour fin, contrôles ronds. Luxe, sobre, dramatique (comme un salon/barbier haut de gamme).
  • Chaleureux & humain → tons clairs et chauds (crème, sable, touche terracotta), coins arrondis, photos lumineuses de personnes, ton convivial et proche.
  • Moderne & épuré → fond clair, beaucoup de blanc, sans-serif net, minimalisme, lignes simples.
  • Fun & coloré → couleurs vives assumées, formes ludiques, énergie.

- EN-TÊTE : barre fixe sobre (logo + ancres + 1 bouton d'action clair, ex. "Prendre rendez-vous" / "Devis gratuit").
- DÉTAILS "PRO" : survols avec soulignés/transitions discrètes, icônes fines cohérentes, pied de page RICHE et utile (adresse, horaires, téléphone, réseaux sociaux, mentions).
- ANTI-CLICHÉS : bannis "Bienvenue sur notre site", les textes vagues, les 3 émojis en ligne comme seule illustration, les cartes colorées répétées. Chaque texte sonne VRAI et spécifique à "${a.nom}" (${a.metier}).

=== PHOTOS ===
${wantPhotos
  ? `- Intègre de VRAIES photos pertinentes via des <img> pointant vers "https://loremflickr.com/{largeur}/{hauteur}/{MOTS_CLES_ANGLAIS}" (mots-clés séparés par des virgules, choisis d'après "${a.metier}" — ex. boulangerie: bakery,bread,pastry). Tailles réalistes (1200/800, 800/600, 600/600).
- Une grande photo en héro (en arrière-plan, avec un dégradé foncé par-dessus pour la lisibilité du texte), et des photos dans "à propos", les prestations et la galerie.
- CHAQUE <img> : loading="lazy", style object-fit:cover, un conteneur avec un dégradé de ${a.couleur} en arrière-plan (fallback visible), et onerror="this.style.display='none'" pour qu'une photo manquante laisse voir le dégradé — JAMAIS un trou blanc.`
  : `- Style épuré SANS photo : dégradés élégants de ${a.couleur}, formes, grands émojis ou icônes SVG inline. Les galeries = blocs colorés stylés avec légendes.`}

=== ANIMATIONS ===
${wantAnim
  ? `- Animations discrètes et élégantes jouées AU CHARGEMENT via @keyframes CSS (fondu/glissé léger) + transitions douces au survol. Elles doivent se terminer sur un contenu VISIBLE.`
  : `- AUCUNE animation d'apparition : site sobre, net et rapide. Uniquement de légères transitions au survol des boutons/liens.`}

=== VISIBILITÉ (IMPÉRATIF ABSOLU) ===
- TOUT le contenu est visible IMMÉDIATEMENT au chargement, même si JavaScript est désactivé.
- N'utilise JAMAIS opacity:0 / visibility:hidden / un transform masquant qui attendrait un script, un IntersectionObserver ou un événement de scroll pour réapparaître. Aucune section ne doit jamais rester invisible.
- N'ajoute AUCUN JavaScript indispensable à l'affichage : le site doit être parfait en HTML/CSS seuls.

=== CONTRAINTES TECHNIQUES (IMPÉRATIF) ===
- Réponds UNIQUEMENT avec le code HTML : un document complet commençant par <!doctype html>. AUCUN texte, AUCUN commentaire d'explication, AUCUNE balise markdown avant ou après. Jamais de <thinking>.
- Tout en français. <title> et <meta name="description"> optimisés pour le métier et la ville. Tout le CSS dans une <style> interne. Ressources externes autorisées : Google Fonts (<link>) et les photos loremflickr ci-dessus. Rien d'autre.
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
    const site = { html, answers, paid: false, createdAt: Date.now() };

    // Si le client est connecté, on rattache le site à son compte.
    const user = await currentUser(req);
    if (user) {
      site.ownerId = user.id;
      site.ownerEmail = user.email;
      user.sites = Array.isArray(user.sites) ? user.sites : [];
      if (!user.sites.includes(id)) user.sites.push(id);
      await kv.set(userKey(user.email), user);
    }

    await kv.set(`site:${id}`, site, { ex: 60 * 60 * 24 * 90 }); // conserve 90 jours tant que non payé

    return res.status(200).json({ id, html });
  } catch (e) {
    console.error('generate error:', e);
    const code = e?.status === 429 ? 'rate_limited' : 'server_error';
    return res.status(e?.status === 429 ? 429 : 500).json({ error: code, message: e?.message });
  }
}
