// POST /api/generate
// Reçoit le brief du client, va chercher de vraies photos (Unsplash),
// demande à Claude de générer son site, le stocke et renvoie { id, html }.
import Anthropic from '@anthropic-ai/sdk';
import { kv } from '@vercel/kv';
import crypto from 'node:crypto';
import { currentUser, userKey } from './_lib/auth.js';

const client = new Anthropic(); // lit ANTHROPIC_API_KEY
const MODEL = process.env.GEN_MODEL || 'claude-haiku-5-5';

// Métier (FR) -> mots-clés de recherche photo (EN, meilleurs résultats Unsplash)
function metierToQuery(metier) {
  const m = String(metier || '').toLowerCase();
  const map = [
    [/(boulanger|patisser|pâtisser)/, 'bakery bread pastry'],
    [/(coiff|barbier|barber)/, 'hair salon barber'],
    [/(restaur|traiteur|cuisine|chef|bistro|café|cafe|pizz)/, 'restaurant food'],
    [/(coach|sport|fitness|muscu|yoga|pilates)/, 'fitness gym training'],
    [/(bien-être|bien etre|massage|spa|relax)/, 'spa wellness massage'],
    [/(beaut|esthé|esthe|ongle|nail|maquill)/, 'beauty salon skincare'],
    [/(plomb|électri|electri|maçon|macon|btp|rénov|renov|menuis|peintre|artisan|chantier)/, 'construction craftsman tools'],
    [/(fleur|fleuri)/, 'florist flowers'],
    [/(photograph)/, 'photography camera'],
    [/(avocat|juriste|notaire|comptab)/, 'modern office desk'],
    [/(immobil|agent)/, 'real estate house interior'],
    [/(garage|auto|mécan|mecan|carross)/, 'car garage auto'],
    [/(jardin|paysag|espaces verts)/, 'garden landscaping'],
    [/(dentist|médecin|medecin|kiné|kine|ostéo|osteo|santé|sante|clinic)/, 'medical clinic'],
    [/(tatou|tattoo)/, 'tattoo studio'],
  ];
  for (const [re, q] of map) if (re.test(m)) return q;
  return metier || 'business shop';
}

async function fetchPhotos(query, n = 6) {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return [];
  try {
    const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${n}&orientation=landscape&content_filter=high`;
    const r = await fetch(url, { headers: { Authorization: `Client-ID ${key}` } });
    if (!r.ok) return [];
    const data = await r.json();
    return (data.results || []).map(p => p?.urls?.regular).filter(Boolean);
  } catch { return []; }
}

function buildPrompt(a, photos) {
  const services = String(a.services || '').split(/[\n,;]+/).map(s => s.trim()).filter(Boolean);
  const wantAnim = !(String(a.animations || '').toLowerCase().includes('non') || String(a.animations || '').toLowerCase().includes('sobre'));
  const premium = String(a.ambiance || '').toLowerCase().includes('premium');

  const photosBlock = photos.length
    ? `- Tu DOIS utiliser ces VRAIES photos (URLs exactes, dans cet ordre), ne les modifie pas :
${photos.map((u, i) => `  ${i + 1}. ${u}`).join('\n')}
- Photo 1 = arrière-plan du héro (CSS background-image, object-fit:cover). Les autres dans "à propos", prestations et galerie.
- Chaque image : object-fit:cover, loading="lazy". ${premium ? 'Applique "filter:grayscale(100%) contrast(1.05)" pour un rendu noir & blanc cohérent.' : 'Garde les photos en couleur, lumineuses.'}
- Sur la photo du héro (et toute image servant de fond à du texte) : applique un VOILE SOMBRE semi-transparent (dégradé, ex. rgba(0,0,0,.5)) et écris le texte en CLAIR (blanc/crème). La lisibilité est PRIORITAIRE, quelle que soit l'ambiance ; le reste du site peut rester clair et chaleureux.`
    : `- Aucune photo externe disponible : NE mets AUCUNE balise <img> vers l'extérieur (elles casseraient). Compose un design soigné avec des dégradés doux, des formes et des icônes SVG inline. Les galeries = blocs stylés avec légendes. Le rendu doit rester riche et élégant, PAS vide.`;

  return `Tu es un directeur artistique et développeur web d'élite. Crée un site vitrine une-page sur-mesure, avec effet "wow", qui convertit.

=== BRIEF CLIENT ===
- Activité : ${a.metier}
- Nom : ${a.nom}
- Accroche : ${a.pitch}
- Prestations : ${services.length ? services.join(' | ') : a.services}
- Cible : ${a.cible}
- Objectif n°1 : ${a.but}
- Ambiance : ${a.ambiance}
- Couleur d'accent : ${a.couleur}
- Ville : ${a.ville || 'non précisé'}
- Contact : ${a.contact || 'non précisé'}

=== MISSION ===
1. ADAPTE TOUT au métier "${a.metier}" : vocabulaire, sections et codes réels de ce métier. Rien de générique.
2. SECTIONS selon le métier : resto -> carte/prix/horaires/réserver ; artisan/BTP -> réalisations/zone/devis/garanties ; coach/bien-être -> forfaits/témoignages/RDV ; commerce -> produits/horaires/plan ; services pros -> méthode/études de cas/FAQ ; beauté/coiffure -> prestations+tarifs/galerie/réservation.
3. CTA PRINCIPAL selon l'objectif "${a.but}" (RDV -> "Prendre rendez-vous" ; devis -> formulaire + "Devis gratuit" ; Google -> textes riches avec "${a.ville || ''}" + FAQ ; montrer -> grande galerie).

=== CONTENU ===
- Contenu crédible, précis, chaleureux. Bénéfices concrets pour "${a.cible}". Jamais de "Lorem ipsum" ni de [crochets].
- 2-3 témoignages réalistes (prénom + ville + étoiles), 3-4 chiffres/arguments de confiance, FAQ de 3-4 questions.
- Intègre le contact (${a.contact || 'invente un email et téléphone cohérents'}) en section contact + footer.

=== DIRECTION ARTISTIQUE ===
- PAR DÉFAUT le site est CLAIR, lumineux et accueillant. SEULE l'ambiance "Premium & élégant" utilise un fond sombre. Ici l'ambiance est "${a.ambiance}" -> ${premium ? 'fond sombre, luxe, dramatique.' : 'fond clair et lumineux, surtout PAS sombre.'}
- Ambiances : Chaleureux & humain -> tons crème/sable/terracotta, chaud, arrondi, convivial. Moderne & épuré -> blanc, minimal, net. Fun & coloré -> vif, énergique.
- HÉRO plein écran (~85vh) marquant : grand titre, sous-titre court, 1 bouton d'action en pilule.
- TYPO : titrage à caractère + texte lisible (2 Google Fonts). COULEUR d'accent ${a.couleur} avec parcimonie ; JAMAIS de dégradés multicolores partout.
- Boutons en pilule, survols doux, mise en page asymétrique (alternance image/texte), rythme aéré, footer riche (adresse, horaires, téléphone, réseaux). Responsive mobile-first.
- NAVIGATION 100% FONCTIONNELLE : chaque lien du menu est un <a href="#id"> pointant vers une section AYANT cet id (vérifie que chaque id existe). Active "html{scroll-behavior:smooth}" et "scroll-margin-top" (hauteur de l'en-tête) sur les sections pour un défilement propre, sans JavaScript. Téléphone = <a href="tel:...">, email = <a href="mailto:...">. AUCUN lien mort (jamais href="#" seul).
- ANTI-CLICHÉS : pas de "Bienvenue sur notre site", pas de 3 émojis alignés comme seule déco. Chaque texte sonne vrai pour "${a.nom}".

=== PHOTOS ===
${photosBlock}

=== ANIMATION D'ENTRÉE ===
${wantAnim
    ? `- Ajoute un court écran d'accueil : un overlay plein écran (position:fixed, z-index élevé) affichant le nom "${a.nom}" stylé au centre, qui apparaît puis disparaît en fondu via @keyframes CSS en ~1,8s, puis opacity:0 et pointer-events:none. 100% CSS, aucun JavaScript. Le site derrière reste entièrement visible une fois l'overlay effacé.
- Autres animations : discrètes, jouées AU CHARGEMENT en CSS (fondu/glissé léger) + transitions au survol.`
    : `- AUCUNE animation ni écran d'entrée : site sobre, net, rapide. Seulement de légères transitions au survol.`}

=== MISE EN PAGE & RESPONSIVE (IMPÉRATIF) ===
- L'en-tête fixe ne recouvre JAMAIS le contenu : le héro et les sections commencent SOUS l'en-tête (padding-top ≥ hauteur de l'en-tête). Le titre du héro ne doit pas passer sous la barre.
- MOBILE PARFAIT : sur téléphone, le menu devient un menu compact SANS JavaScript — utilise <details>/<summary> pour un menu déroulant (burger) en pur HTML/CSS, ou des liens qui passent proprement à la ligne. Jamais de menu qui déborde ou se chevauche.
- Aucun texte ne se chevauche, ne déborde ni n'est coupé. Espacements cohérents et généreux partout, à toutes les tailles d'écran.
- Formulaires (contact/devis) stylés avec un bouton clair. TOUS les boutons et liens mènent quelque part (ancre valide, tel:, mailto:) — rien d'inerte.

=== LISIBILITÉ (IMPÉRATIF) ===
- Tout texte posé sur une photo DOIT avoir un contraste fort : soit texte clair sur voile sombre, soit texte foncé sur bloc clair OPAQUE. JAMAIS de texte qui se confond avec l'image (ex. brun sur une photo de pain). Dans le doute : héro = voile sombre + texte blanc.

=== VISIBILITÉ (IMPÉRATIF ABSOLU) ===
- TOUT le contenu est visible immédiatement, même sans JavaScript. N'utilise JAMAIS opacity:0 / visibility:hidden qui dépend d'un script ou du scroll pour réapparaître. Aucune section invisible. Aucun JavaScript indispensable à l'affichage.

=== CONTRAINTES TECHNIQUES (IMPÉRATIF) ===
- Réponds UNIQUEMENT avec le code HTML, document complet commençant par <!doctype html>. Aucun texte, commentaire ou markdown avant/après. Jamais de <thinking>.
- Tout en français. <title> et <meta name="description"> optimisés (métier + ville). Tout le CSS en <style> interne. Ressources externes autorisées : Google Fonts (<link>)${photos.length ? ' et les photos images.unsplash.com ci-dessus' : ''}. Rien d'autre.
- Site immédiatement impressionnant, complet, fini, prêt à mettre en ligne.`;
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

    const wantPhotos = !String(answers.photos || '').toLowerCase().includes('non');
    const photos = wantPhotos ? await fetchPhotos(metierToQuery(answers.metier), 6) : [];

    const apiReq = {
      model: MODEL,
      max_tokens: 16000,
      messages: [{ role: 'user', content: buildPrompt(answers, photos) }],
    };
    // Haiku accepte thinking désactivé (rapide). Sonnet/Opus refusent 'disabled'
    // (erreur 400) : on laisse le thinking adaptatif mais avec un effort faible
    // pour rester rapide et sous la limite de 60 s.
    if (/haiku/i.test(MODEL)) {
      apiReq.thinking = { type: 'disabled' };
    } else {
      apiReq.output_config = { effort: 'low' };
    }
    const msg = await client.messages.create(apiReq);

    const text = (msg.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    const html = stripFences(text);
    if (!html || !/<html|<!doctype/i.test(html)) {
      return res.status(502).json({ error: 'generation_failed' });
    }

    const id = crypto.randomBytes(9).toString('base64url');
    const site = { html, answers, paid: false, createdAt: Date.now() };

    const user = await currentUser(req);
    if (user) {
      site.ownerId = user.id;
      site.ownerEmail = user.email;
      user.sites = Array.isArray(user.sites) ? user.sites : [];
      if (!user.sites.includes(id)) user.sites.push(id);
      await kv.set(userKey(user.email), user);
    }

    await kv.set(`site:${id}`, site, { ex: 60 * 60 * 24 * 90 });
    return res.status(200).json({ id, html });
  } catch (e) {
    console.error('generate error:', e);
    const code = e?.status === 429 ? 'rate_limited' : 'server_error';
    return res.status(e?.status === 429 ? 429 : 500).json({ error: code, message: e?.message });
  }
}
