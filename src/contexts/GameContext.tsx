import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { Game, GamePlayer, ChatMessage, GameEvent, EmergencyAlert, AppNotification } from '@/types'
import { useAuth } from './AuthContext'

interface GameContextValue {
  // Partie active (maître du jeu)
  activeGame: Game | null
  setActiveGame: (game: Game | null) => void
  players: GamePlayer[]
  messages: ChatMessage[]
  events: GameEvent[]
  emergencyAlerts: EmergencyAlert[]
  notifications: AppNotification[]
  unreadMessages: number
  unreadAlerts: number

  // Actions
  refreshPlayers: () => Promise<void>
  refreshMessages: (channel?: string) => Promise<void>
  markNotificationRead: (id: string) => void
  clearNotifications: () => void
  addNotification: (n: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) => void
}

const GameContext = createContext<GameContextValue | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth()
  const [activeGame, setActiveGame] = useState<Game | null>(null)
  const [players, setPlayers] = useState<GamePlayer[]>([])
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [events, setEvents] = useState<GameEvent[]>([])
  const [emergencyAlerts, setEmergencyAlerts] = useState<EmergencyAlert[]>([])
  const [notifications, setNotifications] = useState<AppNotification[]>([])

  const unreadMessages = messages.filter(m => !m.is_system_message).length
  const unreadAlerts = emergencyAlerts.filter(a => !a.is_acknowledged).length

  const addNotification = useCallback((n: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) => {
    setNotifications(prev => [
      {
        ...n,
        id: crypto.randomUUID(),
        timestamp: new Date().toISOString(),
        read: false,
      },
      ...prev.slice(0, 49), // Max 50 notifications
    ])
  }, [])

  const markNotificationRead = useCallback((id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
  }, [])

  const clearNotifications = useCallback(() => {
    setNotifications([])
  }, [])

  const refreshPlayers = useCallback(async () => {
    if (!activeGame) return
    const { data } = await supabase
      .from('game_players')
      .select('*')
      .eq('game_id', activeGame.id)
      .order('joined_at', { ascending: true })
    if (data) setPlayers(data as GamePlayer[])
  }, [activeGame])

  const refreshMessages = useCallback(async (channel?: string) => {
    if (!activeGame) return
    let query = supabase
      .from('chat_messages')
      .select('*')
      .eq('game_id', activeGame.id)
      .order('created_at', { ascending: true })
      .limit(100)
    if (channel) query = query.eq('channel', channel)
    const { data } = await query
    if (data) setMessages(data as ChatMessage[])
  }, [activeGame])

  // Abonnements Realtime pour la partie active
  useEffect(() => {
    if (!activeGame || !profile) return

    // Players
    const playersChannel = supabase
      .channel(`game-players-${activeGame.id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'game_players',
        filter: `game_id=eq.${activeGame.id}`,
      }, () => refreshPlayers())
      .subscribe()

    // Messages
    const messagesChannel = supabase
      .channel(`game-messages-${activeGame.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `game_id=eq.${activeGame.id}`,
      }, (payload) => {
        const msg = payload.new as ChatMessage
        setMessages(prev => [...prev.slice(-199), msg])
        if (!msg.is_system_message) {
          addNotification({
            type: 'info',
            title: 'Nouveau message',
            message: msg.content.slice(0, 80),
            game_id: activeGame.id,
          })
        }
      })
      .subscribe()

    // Alertes d'urgence
    const alertsChannel = supabase
      .channel(`game-alerts-${activeGame.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'emergency_alerts',
        filter: `game_id=eq.${activeGame.id}`,
      }, (payload) => {
        const alert = payload.new as EmergencyAlert
        setEmergencyAlerts(prev => [alert, ...prev])
        addNotification({
          type: 'emergency',
          title: '🚨 ALERTE D\'URGENCE',
          message: `Un joueur a déclenché le bouton d'urgence`,
          game_id: activeGame.id,
        })
      })
      .subscribe()

    // Événements
    const eventsChannel = supabase
      .channel(`game-events-${activeGame.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'game_events',
        filter: `game_id=eq.${activeGame.id}`,
      }, (payload) => {
        const event = payload.new as GameEvent
        setEvents(prev => [event, ...prev])
      })
      .subscribe()

    refreshPlayers()
    refreshMessages()

    return () => {
      supabase.removeChannel(playersChannel)
      supabase.removeChannel(messagesChannel)
      supabase.removeChannel(alertsChannel)
      supabase.removeChannel(eventsChannel)
    }
  }, [activeGame?.id, profile?.id])

  return (
    <GameContext.Provider value={{
      activeGame,
      setActiveGame,
      players,
      messages,
      events,
      emergencyAlerts,
      notifications,
      unreadMessages,
      unreadAlerts,
      refreshPlayers,
      refreshMessages,
      markNotificationRead,
      clearNotifications,
      addNotification,
    }}>
      {children}
    </GameContext.Provider>
  )
}

export function useGame() {
  const ctx = useContext(GameContext)
  if (!ctx) throw new Error('useGame doit être utilisé dans GameProvider')
  return ctx
}
