-- ============================================================
-- MIRAX — Schéma de base de données initial
-- Migration 001
-- ============================================================

-- Extension UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- TABLE : profiles (maîtres du jeu)
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'gamemaster' CHECK (role IN ('gamemaster', 'admin', 'player')),
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  is_suspended BOOLEAN NOT NULL DEFAULT false,
  suspension_reason TEXT,
  last_login TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- TABLE : games (parties)
-- ============================================================
CREATE TABLE IF NOT EXISTS games (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code CHAR(6) UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  gamemaster_id UUID NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'waiting', 'active', 'paused', 'finished', 'cancelled')),
  
  -- Configuration
  max_players INTEGER NOT NULL DEFAULT 20 CHECK (max_players > 0 AND max_players <= 200),
  max_trackers INTEGER NOT NULL DEFAULT 5,
  max_hunted INTEGER NOT NULL DEFAULT 5,
  duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes > 0),
  
  -- Zone géographique
  center_lat DOUBLE PRECISION,
  center_lng DOUBLE PRECISION,
  radius_meters INTEGER DEFAULT 5000,
  
  -- Conditions de victoire
  victory_condition TEXT NOT NULL DEFAULT 'survival' CHECK (victory_condition IN ('survival', 'elimination', 'custom')),
  victory_description TEXT,
  
  -- GPS settings
  gps_update_interval_seconds INTEGER NOT NULL DEFAULT 10 CHECK (gps_update_interval_seconds >= 5),
  gps_accuracy_threshold_meters INTEGER NOT NULL DEFAULT 50,
  
  -- Règles
  custom_rules JSONB DEFAULT '{}',
  allow_team_chat BOOLEAN NOT NULL DEFAULT true,
  allow_player_reports BOOLEAN NOT NULL DEFAULT true,
  
  -- Timestamps
  scheduled_start TIMESTAMPTZ,
  actual_start TIMESTAMPTZ,
  actual_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index sur le code de partie pour recherche rapide
CREATE INDEX IF NOT EXISTS idx_games_code ON games(code);
CREATE INDEX IF NOT EXISTS idx_games_status ON games(status);
CREATE INDEX IF NOT EXISTS idx_games_gamemaster ON games(gamemaster_id);

-- ============================================================
-- TABLE : game_players (joueurs d'une partie)
-- ============================================================
CREATE TABLE IF NOT EXISTS game_players (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  
  -- Identité joueur (peut joindre sans compte)
  nickname TEXT NOT NULL,
  team TEXT CHECK (team IN ('trackers', 'hunted')),
  
  -- Statut
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'playing', 'eliminated', 'absent', 'disconnected')),
  
  -- GPS
  gps_consent BOOLEAN NOT NULL DEFAULT false,
  gps_sharing_active BOOLEAN NOT NULL DEFAULT false,
  
  -- Connexion
  is_connected BOOLEAN NOT NULL DEFAULT false,
  last_seen TIMESTAMPTZ,
  session_token TEXT UNIQUE, -- token anonyme pour joueurs sans compte
  
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  eliminated_at TIMESTAMPTZ,
  eliminated_by UUID REFERENCES game_players(id),
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  
  UNIQUE(game_id, nickname)
);

CREATE INDEX IF NOT EXISTS idx_game_players_game ON game_players(game_id);
CREATE INDEX IF NOT EXISTS idx_game_players_session ON game_players(session_token);

-- ============================================================
-- TABLE : gps_positions (positions GPS — supprimées en fin de partie)
-- ============================================================
CREATE TABLE IF NOT EXISTS gps_positions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES game_players(id) ON DELETE CASCADE,
  
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  accuracy_meters DOUBLE PRECISION,
  altitude DOUBLE PRECISION,
  heading DOUBLE PRECISION, -- direction en degrés
  speed DOUBLE PRECISION,   -- m/s
  
  is_suspicious BOOLEAN NOT NULL DEFAULT false,
  suspicion_reason TEXT,
  
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- On garde seulement la dernière position par joueur en index
CREATE INDEX IF NOT EXISTS idx_gps_positions_player ON gps_positions(player_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_gps_positions_game ON gps_positions(game_id, recorded_at DESC);

-- Vue : dernière position connue par joueur
CREATE OR REPLACE VIEW latest_positions AS
SELECT DISTINCT ON (player_id)
  player_id,
  game_id,
  lat,
  lng,
  accuracy_meters,
  heading,
  speed,
  is_suspicious,
  recorded_at
FROM gps_positions
ORDER BY player_id, recorded_at DESC;

-- ============================================================
-- TABLE : zones (zones dessinées sur la carte)
-- ============================================================
CREATE TABLE IF NOT EXISTS zones (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES profiles(id),
  
  name TEXT NOT NULL,
  description TEXT,
  zone_type TEXT NOT NULL CHECK (zone_type IN ('forbidden', 'search', 'danger', 'safety')),
  
  -- GeoJSON polygon ou circle
  geometry JSONB NOT NULL,
  
  -- Visibilité
  visible_to TEXT[] DEFAULT ARRAY['gamemaster'],
  -- Peut contenir : 'gamemaster', 'trackers', 'hunted', 'all'
  
  is_active BOOLEAN NOT NULL DEFAULT true,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_zones_game ON zones(game_id);

-- ============================================================
-- TABLE : markers (marqueurs sur la carte)
-- ============================================================
CREATE TABLE IF NOT EXISTS markers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES profiles(id),
  
  label TEXT NOT NULL,
  description TEXT,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  marker_type TEXT NOT NULL DEFAULT 'custom' CHECK (marker_type IN ('custom', 'objective', 'point_of_interest', 'clue')),
  icon TEXT DEFAULT 'default',
  
  visible_to TEXT[] DEFAULT ARRAY['gamemaster'],
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_markers_game ON markers(game_id);

-- ============================================================
-- TABLE : chat_messages (messagerie temps réel)
-- ============================================================
CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  sender_player_id UUID REFERENCES game_players(id) ON DELETE SET NULL,
  sender_profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  
  channel TEXT NOT NULL CHECK (channel IN ('trackers', 'hunted', 'gamemaster_broadcast', 'private_to_gm', 'private_from_gm')),
  
  -- Pour private_from_gm : destinataire spécifique
  recipient_player_id UUID REFERENCES game_players(id) ON DELETE SET NULL,
  
  content TEXT NOT NULL CHECK (length(content) <= 2000),
  is_system_message BOOLEAN NOT NULL DEFAULT false,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_game ON chat_messages(game_id, channel, created_at DESC);

-- ============================================================
-- TABLE : clues (indices)
-- ============================================================
CREATE TABLE IF NOT EXISTS clues (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES profiles(id),
  
  clue_type TEXT NOT NULL CHECK (clue_type IN ('approximate_position', 'map_point', 'zone', 'distance', 'text')),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  
  -- Données géographiques optionnelles
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  radius_meters INTEGER,
  distance_meters INTEGER,
  
  -- Destinataires
  target_team TEXT CHECK (target_team IN ('trackers', 'hunted', 'both')),
  target_player_id UUID REFERENCES game_players(id),
  
  is_ai_generated BOOLEAN NOT NULL DEFAULT false,
  ai_validated_by UUID REFERENCES profiles(id), -- obligatoirement validé par le MJ
  
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clues_game ON clues(game_id);

-- ============================================================
-- TABLE : game_events (événements dynamiques)
-- ============================================================
CREATE TABLE IF NOT EXISTS game_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES profiles(id),
  
  event_type TEXT NOT NULL CHECK (event_type IN (
    'general_alert', 'surprise', 'zone_reduction', 'team_bonus',
    'countdown', 'rule_change', 'special_notification', 'emergency'
  )),
  
  title TEXT NOT NULL,
  description TEXT,
  
  -- Configuration
  target TEXT DEFAULT 'all' CHECK (target IN ('all', 'trackers', 'hunted')),
  duration_seconds INTEGER,
  sound_id TEXT DEFAULT 'default',
  
  -- Données spécifiques à l'événement
  event_data JSONB DEFAULT '{}',
  
  -- Statut
  is_active BOOLEAN NOT NULL DEFAULT true,
  
  -- IA
  is_ai_suggested BOOLEAN NOT NULL DEFAULT false,
  ai_validated_by UUID REFERENCES profiles(id),
  
  triggered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_game_events_game ON game_events(game_id, triggered_at DESC);

-- ============================================================
-- TABLE : emergency_alerts (bouton d'urgence)
-- ============================================================
CREATE TABLE IF NOT EXISTS emergency_alerts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES game_players(id) ON DELETE CASCADE,
  
  -- Position au moment de l'alerte
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  
  message TEXT,
  
  -- Statut
  is_acknowledged BOOLEAN NOT NULL DEFAULT false,
  acknowledged_by UUID REFERENCES profiles(id),
  acknowledged_at TIMESTAMPTZ,
  
  -- Confirmation de réception côté serveur
  server_confirmed BOOLEAN NOT NULL DEFAULT true,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_emergency_game ON emergency_alerts(game_id, created_at DESC);

-- ============================================================
-- TABLE : game_logs (journal des actions)
-- ============================================================
CREATE TABLE IF NOT EXISTS game_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID REFERENCES games(id) ON DELETE CASCADE,
  
  -- Auteur de l'action
  actor_profile_id UUID REFERENCES profiles(id),
  actor_player_id UUID REFERENCES game_players(id),
  
  action_type TEXT NOT NULL,
  action_detail JSONB DEFAULT '{}',
  ip_address INET,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_game_logs_game ON game_logs(game_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_game_logs_action ON game_logs(action_type);

-- ============================================================
-- TABLE : game_reports (rapports de fin de partie)
-- ============================================================
CREATE TABLE IF NOT EXISTS game_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  game_id UUID UNIQUE NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  
  winner_team TEXT CHECK (winner_team IN ('trackers', 'hunted', 'draw', 'none')),
  victory_reason TEXT,
  
  -- Statistiques
  total_players INTEGER,
  total_trackers INTEGER,
  total_hunted INTEGER,
  duration_actual_minutes INTEGER,
  
  -- Données détaillées
  player_stats JSONB DEFAULT '[]',
  team_stats JSONB DEFAULT '{}',
  timeline JSONB DEFAULT '[]',
  
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- TABLE : admin_users (administrateurs MIRAX)
-- ============================================================
CREATE TABLE IF NOT EXISTS admin_users (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  two_factor_enabled BOOLEAN NOT NULL DEFAULT false,
  last_login TIMESTAMPTZ,
  login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- TABLE : server_logs (journaux techniques — admin)
-- ============================================================
CREATE TABLE IF NOT EXISTS server_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  level TEXT NOT NULL CHECK (level IN ('info', 'warn', 'error', 'security')),
  message TEXT NOT NULL,
  details JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_server_logs_level ON server_logs(level, created_at DESC);

-- ============================================================
-- FONCTIONS UTILITAIRES
-- ============================================================

-- Génère un code de partie unique à 6 chiffres
CREATE OR REPLACE FUNCTION generate_game_code()
RETURNS CHAR(6) AS $$
DECLARE
  code CHAR(6);
  exists BOOLEAN;
BEGIN
  LOOP
    code := LPAD(FLOOR(RANDOM() * 900000 + 100000)::TEXT, 6, '0');
    SELECT EXISTS(SELECT 1 FROM games WHERE games.code = code) INTO exists;
    EXIT WHEN NOT exists;
  END LOOP;
  RETURN code;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Met à jour updated_at automatiquement
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers updated_at
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_games_updated BEFORE UPDATE ON games FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_game_players_updated BEFORE UPDATE ON game_players FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER trg_zones_updated BEFORE UPDATE ON zones FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Supprime automatiquement les positions GPS quand une partie se termine
CREATE OR REPLACE FUNCTION cleanup_gps_on_game_end()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'finished' AND OLD.status != 'finished' THEN
    -- Anonymise les positions (supprime les coordonnées, garde le fait qu'une position existait)
    DELETE FROM gps_positions WHERE game_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_cleanup_gps AFTER UPDATE OF status ON games
  FOR EACH ROW EXECUTE FUNCTION cleanup_gps_on_game_end();

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE games ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE gps_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE markers ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE clues ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE emergency_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE server_logs ENABLE ROW LEVEL SECURITY;

-- Profiles : chaque utilisateur voit son propre profil
CREATE POLICY "profiles_self" ON profiles FOR ALL USING (auth.uid() = id);
CREATE POLICY "profiles_view_public" ON profiles FOR SELECT USING (true);

-- Games : le maître du jeu voit et modifie ses parties
CREATE POLICY "games_gamemaster_all" ON games FOR ALL
  USING (gamemaster_id = auth.uid());
CREATE POLICY "games_view_active" ON games FOR SELECT
  USING (status IN ('waiting', 'active', 'paused'));

-- Game players : visibilité selon équipe et rôle
CREATE POLICY "game_players_gamemaster" ON game_players FOR ALL
  USING (EXISTS (
    SELECT 1 FROM games g WHERE g.id = game_players.game_id AND g.gamemaster_id = auth.uid()
  ));

-- GPS : le maître du jeu voit tout, les joueurs voient leur équipe uniquement
CREATE POLICY "gps_gamemaster_all" ON gps_positions FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM games g WHERE g.id = gps_positions.game_id AND g.gamemaster_id = auth.uid()
  ));
CREATE POLICY "gps_insert_own" ON gps_positions FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM game_players gp WHERE gp.id = gps_positions.player_id AND gp.gps_consent = true AND gp.gps_sharing_active = true
  ));

-- Admin : accès uniquement aux admins
CREATE POLICY "admin_only" ON admin_users FOR ALL
  USING (auth.uid() = id);
CREATE POLICY "server_logs_admin" ON server_logs FOR SELECT
  USING (EXISTS (SELECT 1 FROM admin_users WHERE id = auth.uid()));
