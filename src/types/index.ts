// ============================================================
// MIRAX — Types TypeScript globaux
// ============================================================

export type UserRole = 'gamemaster' | 'admin' | 'player'
export type GameStatus = 'draft' | 'waiting' | 'active' | 'paused' | 'finished' | 'cancelled'
export type PlayerStatus = 'waiting' | 'playing' | 'eliminated' | 'absent' | 'disconnected'
export type Team = 'trackers' | 'hunted'
export type ZoneType = 'forbidden' | 'search' | 'danger' | 'safety'
export type ChatChannel = 'trackers' | 'hunted' | 'gamemaster_broadcast' | 'private_to_gm' | 'private_from_gm'
export type ClueType = 'approximate_position' | 'map_point' | 'zone' | 'distance' | 'text'
export type EventType = 'general_alert' | 'surprise' | 'zone_reduction' | 'team_bonus' | 'countdown' | 'rule_change' | 'special_notification' | 'emergency'
export type VictoryCondition = 'survival' | 'elimination' | 'custom'
export type MarkerType = 'custom' | 'objective' | 'point_of_interest' | 'clue'

export interface Profile {
  id: string
  username: string
  display_name: string
  role: UserRole
  avatar_url: string | null
  is_active: boolean
  is_suspended: boolean
  suspension_reason: string | null
  last_login: string | null
  created_at: string
  updated_at: string
}

export interface Game {
  id: string
  code: string
  name: string
  description: string | null
  gamemaster_id: string
  status: GameStatus
  max_players: number
  max_trackers: number
  max_hunted: number
  duration_minutes: number
  center_lat: number | null
  center_lng: number | null
  radius_meters: number | null
  victory_condition: VictoryCondition
  victory_description: string | null
  gps_update_interval_seconds: number
  gps_accuracy_threshold_meters: number
  custom_rules: Record<string, unknown>
  allow_team_chat: boolean
  allow_player_reports: boolean
  scheduled_start: string | null
  actual_start: string | null
  actual_end: string | null
  created_at: string
  updated_at: string
  // Computed
  gamemaster?: Profile
  players?: GamePlayer[]
}

export interface GamePlayer {
  id: string
  game_id: string
  profile_id: string | null
  nickname: string
  team: Team | null
  status: PlayerStatus
  gps_consent: boolean
  gps_sharing_active: boolean
  is_connected: boolean
  last_seen: string | null
  session_token: string | null
  joined_at: string
  eliminated_at: string | null
  eliminated_by: string | null
  created_at: string
  updated_at: string
  // Computed
  latest_position?: GpsPosition | null
}

export interface GpsPosition {
  id: string
  game_id: string
  player_id: string
  lat: number
  lng: number
  accuracy_meters: number | null
  altitude: number | null
  heading: number | null
  speed: number | null
  is_suspicious: boolean
  suspicion_reason: string | null
  recorded_at: string
}

export interface Zone {
  id: string
  game_id: string
  created_by: string
  name: string
  description: string | null
  zone_type: ZoneType
  geometry: GeoJSONGeometry
  visible_to: string[]
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface GeoJSONGeometry {
  type: 'Polygon' | 'Point' | 'Circle'
  coordinates?: number[][] | number[]
  center?: [number, number]
  radius?: number
}

export interface MapMarker {
  id: string
  game_id: string
  created_by: string
  label: string
  description: string | null
  lat: number
  lng: number
  marker_type: MarkerType
  icon: string
  visible_to: string[]
  created_at: string
}

export interface ChatMessage {
  id: string
  game_id: string
  sender_player_id: string | null
  sender_profile_id: string | null
  channel: ChatChannel
  recipient_player_id: string | null
  content: string
  is_system_message: boolean
  created_at: string
  // Computed
  sender_name?: string
}

export interface Clue {
  id: string
  game_id: string
  created_by: string
  clue_type: ClueType
  title: string
  content: string
  lat: number | null
  lng: number | null
  radius_meters: number | null
  distance_meters: number | null
  target_team: 'trackers' | 'hunted' | 'both' | null
  target_player_id: string | null
  is_ai_generated: boolean
  ai_validated_by: string | null
  sent_at: string
}

export interface GameEvent {
  id: string
  game_id: string
  created_by: string
  event_type: EventType
  title: string
  description: string | null
  target: 'all' | 'trackers' | 'hunted'
  duration_seconds: number | null
  sound_id: string
  event_data: Record<string, unknown>
  is_active: boolean
  is_ai_suggested: boolean
  ai_validated_by: string | null
  triggered_at: string
  expires_at: string | null
}

export interface EmergencyAlert {
  id: string
  game_id: string
  player_id: string
  lat: number | null
  lng: number | null
  message: string | null
  is_acknowledged: boolean
  acknowledged_by: string | null
  acknowledged_at: string | null
  server_confirmed: boolean
  created_at: string
  // Computed
  player?: GamePlayer
}

export interface GameLog {
  id: string
  game_id: string | null
  actor_profile_id: string | null
  actor_player_id: string | null
  action_type: string
  action_detail: Record<string, unknown>
  ip_address: string | null
  created_at: string
}

export interface GameReport {
  id: string
  game_id: string
  winner_team: 'trackers' | 'hunted' | 'draw' | 'none' | null
  victory_reason: string | null
  total_players: number | null
  total_trackers: number | null
  total_hunted: number | null
  duration_actual_minutes: number | null
  player_stats: PlayerStat[]
  team_stats: Record<string, unknown>
  timeline: TimelineEvent[]
  generated_at: string
}

export interface PlayerStat {
  player_id: string
  nickname: string
  team: Team
  status: PlayerStatus
  distance_traveled_meters: number
  time_active_minutes: number
}

export interface TimelineEvent {
  timestamp: string
  type: string
  description: string
  actor?: string
}

export interface AISuggestion {
  type: 'clue' | 'event' | 'scenario'
  title: string
  content: string
  data?: Record<string, unknown>
}

// État de l'application
export interface AppNotification {
  id: string
  type: 'info' | 'success' | 'warning' | 'error' | 'emergency'
  title: string
  message: string
  timestamp: string
  read: boolean
  game_id?: string
}

// Payload Supabase Realtime
export interface RealtimePayload<T> {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE'
  new: T
  old: Partial<T>
  schema: string
  table: string
}
