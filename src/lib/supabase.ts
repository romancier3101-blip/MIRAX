import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Variables VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY manquantes. Vérifiez votre fichier .env'
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
})

// Helper : log une action dans game_logs
export async function logAction(params: {
  game_id?: string
  actor_profile_id?: string
  actor_player_id?: string
  action_type: string
  action_detail?: Record<string, unknown>
}) {
  try {
    await supabase.from('game_logs').insert({
      game_id: params.game_id ?? null,
      actor_profile_id: params.actor_profile_id ?? null,
      actor_player_id: params.actor_player_id ?? null,
      action_type: params.action_type,
      action_detail: params.action_detail ?? {},
    })
  } catch {
    // Silencieux — les logs ne doivent pas bloquer l'interface
  }
}
