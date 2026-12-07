# Site Express — version serveur

Générateur de sites web par IA avec paiement en ligne.
Le client décrit son projet → l'IA génère son site → il paie → le site est mis en ligne à son adresse.

## 🧩 Les comptes à créer (tous gratuits à l'ouverture)

| # | Compte | À quoi ça sert | Lien |
|---|--------|----------------|------|
| 1 | **Anthropic Console** | Ta clé API Claude : c'est elle qui génère les sites (tu paies quelques centimes par site généré) | https://console.anthropic.com |
| 2 | **Stripe** | Encaisser les paiements des clients (290€ / 29€ par mois) | https://dashboard.stripe.com/register |
| 3 | **Vercel** | Héberger le site et brancher ton nom de domaine | https://vercel.com/signup |
| 4 | **GitHub** | (déjà fait) Vercel se connecte à ton dépôt pour déployer | https://github.com |

## 🔑 Les clés à récupérer

- **Anthropic** → Console → *API Keys* → *Create Key* → copie `sk-ant-...`
- **Stripe** → Dashboard → *Développeurs > Clés API* → copie la *clé secrète* `sk_test_...` (commence en mode **Test**)
- **Stripe webhook** → voir l'étape 4 ci-dessous (donne `whsec_...`)

## 🚀 Déploiement (une fois les comptes créés)

### 1. Importer le projet dans Vercel
- Vercel → *Add New > Project* → importe ce dépôt GitHub.
- **Root Directory** : `site-express`.
- Framework preset : *Other*. Clique *Deploy* (il échouera tant que les variables ne sont pas mises, c'est normal).

### 2. Créer la base KV (stockage des sites)
- Dans le projet Vercel → onglet *Storage* → *Create Database* → **KV** (Redis).
- Connecte-la au projet : Vercel ajoute tout seul `KV_REST_API_URL` et `KV_REST_API_TOKEN`.

### 3. Ajouter les variables d'environnement
Projet Vercel → *Settings > Environment Variables*, ajoute :

| Nom | Valeur |
|-----|--------|
| `ANTHROPIC_API_KEY` | ta clé `sk-ant-...` |
| `GEN_MODEL` | `claude-haiku-5-5` (rapide/éco) ou `claude-sonnet-5-5` (plus qualitatif) |
| `STRIPE_SECRET_KEY` | ta clé `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` (étape 4) |
| `PUBLIC_BASE_URL` | l'URL de ton site (ex. `https://ton-projet.vercel.app`, puis ton domaine) |

Redéploie (*Deployments > Redeploy*).

### 4. Brancher le webhook Stripe
- Stripe → *Développeurs > Webhooks* → *Ajouter un endpoint*.
- URL : `https://TON-DOMAINE/api/webhook`
- Événement à écouter : `checkout.session.completed`
- Copie le *Signing secret* `whsec_...` → remets-le dans la variable `STRIPE_WEBHOOK_SECRET` sur Vercel → redéploie.

### 5. (plus tard) Ton nom de domaine
- Vercel → *Settings > Domains* → ajoute `coachchildren.com` et suis les instructions DNS.
- Mets à jour `PUBLIC_BASE_URL` avec ce domaine.

## 💳 Comment l'argent arrive

Client paie via Stripe → Stripe prélève sa commission (~1,5 % + 0,25 €) → l'argent est versé sur ton compte bancaire (réglages Stripe). En mode **Test**, utilise la carte `4242 4242 4242 4242`, date future, CVC au hasard.

## 🏗️ Comment ça marche (technique)

- `public/index.html` : page de vente + questionnaire.
- `api/generate.js` : génère le site via Claude, le stocke dans KV, renvoie l'aperçu.
- `api/checkout.js` : crée la session de paiement Stripe.
- `api/webhook.js` : Stripe confirme → le site passe en « payé ».
- `api/site.js` (`/s/:id`) : sert le site EN LIGNE, seulement s'il est payé.

## 🧪 Tester en local (facultatif)

```bash
cd site-express
npm install
cp .env.example .env   # remplis tes clés
npx vercel dev
```

> Note : la formule Sérénité est pour l'instant un abonnement 29€/mois. Le forfait de mise en place (ex. 290€ + 29€/mois) pourra être ajouté ensuite.
