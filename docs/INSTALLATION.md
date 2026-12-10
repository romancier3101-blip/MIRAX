# MIRAX — Guide d'installation

## Prérequis

- Node.js 18+ ([nodejs.org](https://nodejs.org))
- Un compte Supabase gratuit ([supabase.com](https://supabase.com))
- Un compte Vercel gratuit ([vercel.com](https://vercel.com)) — pour le déploiement
- Un compte Groq gratuit ([console.groq.com](https://console.groq.com)) — optionnel, pour l'IA

---

## Étape 1 — Créer le projet Supabase

1. Allez sur [supabase.com](https://supabase.com) → **New Project**
2. Choisissez un nom (ex : `mirax-prod`) et un mot de passe fort pour la base de données
3. Sélectionnez la région la plus proche
4. Attendez la création (1-2 minutes)

---

## Étape 2 — Configurer la base de données

1. Dans Supabase → **SQL Editor** → **New Query**
2. Copiez le contenu de `supabase/migrations/001_initial_schema.sql`
3. Exécutez la requête

---

## Étape 3 — Créer le compte administrateur

Dans Supabase → **SQL Editor** :

```sql
-- Créez d'abord un compte via Supabase Auth Dashboard
-- Authentication → Users → Add User
-- Email : admin@votredomaine.com
-- Password : [mot de passe fort]

-- Puis exécutez en remplaçant l'UUID par l'ID réel de l'utilisateur créé :
INSERT INTO admin_users (id, username) VALUES ('UUID-DE-LADMIN', 'admin');
INSERT INTO profiles (id, username, display_name, role) VALUES ('UUID-DE-LADMIN', 'admin', 'Administrateur', 'admin');
```

---

## Étape 4 — Déployer la Edge Function IA

```bash
# Installez la CLI Supabase
npm install -g supabase

# Connectez-vous
supabase login

# Liez votre projet
supabase link --project-ref VOTRE_PROJECT_REF

# Déployez la function
supabase functions deploy ai-assist

# Configurez la clé Groq (optionnel)
supabase secrets set GROQ_API_KEY=gsk_votre_cle
```

---

## Étape 5 — Configurer l'application React

```bash
# Dans le dossier mirax/
cp .env.example .env

# Remplissez .env avec :
# - VITE_SUPABASE_URL : Settings → API → Project URL
# - VITE_SUPABASE_ANON_KEY : Settings → API → anon public
```

---

## Étape 6 — Lancer en développement

```bash
npm install
npm run dev
# → http://localhost:5173
```

---

## Étape 7 — Déployer sur Vercel

```bash
# Option A : via CLI
npm install -g vercel
vercel --prod

# Option B : via GitHub
# 1. Poussez le code sur GitHub
# 2. Importez le repo sur vercel.com
# 3. Ajoutez les variables d'environnement dans Vercel Dashboard
```

Variables à configurer dans Vercel :
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

---

## Limites des services gratuits

| Service | Limite gratuite | Impact MIRAX |
|---------|----------------|--------------|
| Supabase DB | 500 MB stockage | ~100k parties |
| Supabase Auth | 50k utilisateurs | Largement suffisant |
| Supabase Realtime | 200 connexions simultanées | ~10 parties de 20j simultanées |
| Supabase Edge Functions | 500k invocations/mois | IA utilisable |
| Vercel | 100 GB bande passante/mois | Largement suffisant |
| Groq | 14 400 req/jour | ~200 parties/jour |
| **Supabase pause** | **Projet suspendu après 7j inactivité** | **Relancer manuellement** |

---

## Maintenance

**Éviter la suspension Supabase :** Accédez au dashboard Supabase au moins une fois par semaine.

**Logs d'erreur :** Espace Admin → Journaux techniques.

**Réinitialiser les positions GPS :** Exécutées automatiquement à la fin de chaque partie.
