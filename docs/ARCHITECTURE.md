# MIRAX — Architecture technique

## Vue d'ensemble

```
Navigateur (React + Vite)
    │
    ├── /gm/*      → Espace maître du jeu (desktop)
    ├── /play/*    → Espace joueur (mobile)
    └── /admin/*   → Espace administrateur
         │
         ↓
    Supabase
    ├── PostgreSQL  (données, RLS)
    ├── Auth        (JWT, maîtres du jeu + admins)
    ├── Realtime    (WebSockets → GPS, chat, alertes)
    └── Edge Functions (Deno → IA Groq, côté serveur)
```

## Flux GPS

```
Téléphone du joueur
    │ navigator.geolocation.getCurrentPosition()
    ↓
Supabase gps_positions (INSERT)
    │ Realtime broadcast
    ↓
Navigateur du maître du jeu
    │ setPositions({ player_id: GpsPosition })
    ↓
Carte Leaflet (marqueur temps réel)
```

## Flux d'urgence

```
Joueur appuie sur URGENCE
    │ getCurrentPosition() → 5s timeout
    ↓
Supabase emergency_alerts (INSERT) → server_confirmed: true
    │ Realtime
    ↓
Maître du jeu → notification visuelle + sonore
```

## Sécurité (Row Level Security)

- Les joueurs ne peuvent insérer des positions GPS que si gps_consent = true
- Le maître du jeu voit toutes les positions de sa partie
- Les joueurs ne voient que les positions de leur équipe (via la logique applicative)
- L'espace admin est isolé par la table admin_users + vérification applicative
- La clé API Groq n'est jamais exposée côté client (Edge Function uniquement)

## Suppression automatique des données GPS

Le trigger `trg_cleanup_gps` s'exécute quand `games.status` passe à `finished`.
Il supprime toutes les lignes de `gps_positions` pour cette partie.
Les rapports (game_reports) ne conservent que des statistiques anonymisées.
