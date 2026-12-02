# 3ADev Client Hunter

**Find opportunities. Connect businesses. Build solutions.**

Plateforme full-stack de prospection B2B internationale par IA, CRM commercial et portail client Inbound pour **3ADev Innovation**.

## Architecture & Fonctionnalités

- **Portail Public Inbound (`/public/*`)** : Vitrine multilingue (FR/EN), présentation des 18 services commercialisés, formulaire de demande de projet sécurisé avec référence `3AD-YYYY-XXXXXX`, consentement RGPD, pièces jointes vérifiées, et page de confidentialité avec demandes de désinscription/suppression.
- **Hunter Engine Outbound (`/hunter`, `/campaigns`)** : Découverte multi-sources en temps réel (Gemini Search Grounding, Brave Search API, Tavily API, Google Places API, signaux RFP/appels d’offres) + détection d’intentions d’achat actives + audit web non intrusif + scoring pondéré sur 100 points.
- **CRM & Pipeline (`/leads`, `/kanban`, `/companies`, `/inquiries`)** : Vue table filtrable, Kanban 12 statuts, fusion des doublons, export CSV, fiches détaillées A–K, conversion des demandes entrantes en prospects et environnement `DEMO` isolé (`isDemo: true`).
- **IA & Communication (`/assistant`, `/messages`)** : Sales Assistant Hunter AI connecté aux données réelles du CRM, préparation de liens WhatsApp (`wa.me` avec suivi honnête des liens ouverts), intégration WhatsApp Business Cloud API et envoi d’e-mails via Resend.
- **Sécurité & Persistance** : Firebase Authentication + Cloud Firestore avec règles `firestore.rules` durcies (aucune lecture publique des prospects/demandes, validation stricte de schéma, journaux d’audit immuables), et protection anti-SSRF sur les diagnostics web.

## Coordonnées commerciales configurées

- **E-mail commercial** : `aryusayi2@gmail.com`
- **WhatsApp** : `0140068605` (normalisé `+2290140068605`)
- **Domaine Inbound configurable** : `leads.3adev-innovation.com`

## Variables d’environnement (Secrets côté serveur uniquement)

Voir `.env.example` :

- `GEMINI_API_KEY` : Requis pour Hunter AI et Google Search Grounding.
- `APP_URL` : URL publique du déploiement (utilisée pour `sitemap.xml` et `robots.txt`).
- `BRAVE_SEARCH_API_KEY` *(optionnel)* : Connecteur Brave Search API.
- `TAVILY_API_KEY` *(optionnel)* : Connecteur Tavily API.
- `GOOGLE_PLACES_API_KEY` *(optionnel)* : Connecteur Google Places API.
- `RESEND_API_KEY` & `RESEND_FROM_EMAIL` *(optionnel)* : Envoi d’e-mails commerciaux via Resend.
- `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN` *(optionnel)* : Envoi automatisé et webhooks WhatsApp Business Cloud API.

> Ne placez jamais de secrets API dans le code client (`VITE_*`) ni dans Firestore.

## Scripts & Commandes

```bash
# Installer les dépendances
npm install

# Démarrer en développement (Express + Vite sur le port 3000)
npm run dev

# Vérifier les types TypeScript
npm run lint

# Compiler le bundle de production
npm run build

# Démarrer en production
NODE_ENV=production npm start

# Exécuter les tests automatisés et la validation ESLint des règles Firestore
npx eslint firestore.rules
npx tsx --test firestore.rules.test.ts tests/app.test.ts
```

## Validation & Tests

1. **Test 1 — Prospection & Qualification IA** : Lancez une recherche dans `/hunter` (ou testez un connecteur dans `/integrations`). Les sources sans secret affichent `Configuration requise`.
2. **Test 2 — CRM, Kanban & Doublons** : Créez/modifiez un prospect dans `/leads`, déplacez-le dans `/kanban`, testez la fusion de doublons et l’export CSV.
3. **Test 3 — Portail Public & Sécurité** : Soumettez une demande sur `/public/request-project`, vérifiez la référence `3AD-...` et son apparition dans `/inquiries` (administrateur connecté uniquement).
4. **Test 4 — WhatsApp & E-mail** : Préparez un message `wa.me` et vérifiez le statut `lien_ouvert` ; testez Resend via `/messages` ou `/leads/:id`.
5. **Test 5 — Isolation DEMO** : Activez le mode DEMO dans l’en-tête et gérez les fiches DEMO depuis `/settings/security`.
