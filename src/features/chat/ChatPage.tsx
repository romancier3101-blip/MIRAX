import { useState, useEffect, useRef } from 'react'
import { Send, Users, MessageSquare, Radio } from 'lucide-react'
import { useGame } from '@/contexts/GameContext'
import { useAuth } from '@/contexts/AuthContext'
import { supabase } from '@/lib/supabase'
import { ChatMessage, ChatChannel, GamePlayer } from '@/types'
import { Button } from '@/components/ui/Button'
import { formatTime } from '@/lib/utils'
import { cn } from '@/lib/utils'
import { miraxToast } from '@/components/ui/Toast'

type ChannelTab = 'trackers' | 'hunted' | 'broadcast' | 'private'

export function ChatPage() {
  const { activeGame, players } = useGame()
  const { profile } = useAuth()
  const [activeTab, setActiveTab] = useState<ChannelTab>('trackers')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [selectedPlayer, setSelectedPlayer] = useState<GamePlayer | null>(null)
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  const channelMap: Record<ChannelTab, ChatChannel> = {
    trackers:  'trackers',
    hunted:    'hunted',
    broadcast: 'gamemaster_broadcast',
    private:   'private_from_gm',
  }

  useEffect(() => {
    if (!activeGame) return
    loadMessages()

    const channel = supabase
      .channel(`chat-gm-${activeGame.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `game_id=eq.${activeGame.id}`,
      }, (payload) => {
        setMessages(prev => [...prev.slice(-299), payload.new as ChatMessage])
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [activeGame?.id, activeTab, selectedPlayer?.id])

  async function loadMessages() {
    if (!activeGame) return
    let query = supabase
      .from('chat_messages')
      .select('*')
      .eq('game_id', activeGame.id)
      .order('created_at', { ascending: true })
      .limit(100)

    if (activeTab === 'private' && selectedPlayer) {
      query = query.or(`and(channel.eq.private_from_gm,recipient_player_id.eq.${selectedPlayer.id}),and(channel.eq.private_to_gm,sender_player_id.eq.${selectedPlayer.id})`)
    } else if (activeTab !== 'private') {
      query = query.eq('channel', channelMap[activeTab])
    }

    const { data } = await query
    if (data) {
      setMessages(data as ChatMessage[])
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
    }
  }

  async function sendMessage() {
    if (!input.trim() || !activeGame || !profile) return
    setSending(true)

    const channel = channelMap[activeTab]
    const payload: Partial<ChatMessage> = {
      game_id: activeGame.id,
      sender_profile_id: profile.id,
      channel,
      content: input.trim(),
      is_system_message: false,
    }

    if (activeTab === 'private' && selectedPlayer) {
      payload.recipient_player_id = selectedPlayer.id
    }

    const { error } = await supabase.from('chat_messages').insert(payload)
    setSending(false)

    if (error) {
      miraxToast('error', 'Impossible d\'envoyer le message')
    } else {
      setInput('')
    }
  }

  if (!activeGame) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <p>Aucune partie active</p>
      </div>
    )
  }

  const tabs = [
    { id: 'trackers', label: 'Traqueurs', icon: Users, color: 'tracker' },
    { id: 'hunted',   label: 'Recherchés', icon: Users, color: 'hunted' },
    { id: 'broadcast', label: 'Tous', icon: Radio, color: 'blue' },
    { id: 'private',  label: 'Privé', icon: MessageSquare, color: 'default' },
  ]

  return (
    <div className="flex h-full">
      {/* Onglets canaux */}
      <div className="w-48 bg-mirax-surface border-r border-mirax-border flex flex-col">
        <div className="p-3 border-b border-mirax-border">
          <h3 className="text-sm font-semibold text-white">Canaux</h3>
        </div>
        <nav className="flex-1 p-2 space-y-1">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id as ChannelTab); setSelectedPlayer(null) }}
              className={cn(
                'w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors text-left',
                activeTab === tab.id
                  ? 'bg-accent-blue/20 text-white border border-accent-blue/20'
                  : 'text-gray-400 hover:text-white hover:bg-mirax-hover'
              )}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Liste joueurs pour privé */}
        {activeTab === 'private' && (
          <div className="border-t border-mirax-border p-2 flex-1 overflow-y-auto">
            <p className="text-xs text-gray-500 px-2 py-1">Sélectionner un joueur</p>
            {players.map(p => (
              <button
                key={p.id}
                onClick={() => setSelectedPlayer(p)}
                className={cn(
                  'w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs transition-colors',
                  selectedPlayer?.id === p.id ? 'bg-mirax-hover text-white' : 'text-gray-400 hover:text-white hover:bg-mirax-surface'
                )}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${p.team === 'trackers' ? 'bg-tracker' : 'bg-hunted'}`} />
                {p.nickname}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Zone de messages */}
      <div className="flex-1 flex flex-col bg-mirax-bg">
        {/* Header canal */}
        <div className="h-12 border-b border-mirax-border bg-mirax-surface px-4 flex items-center gap-2">
          <span className="text-sm font-medium text-white">
            {activeTab === 'trackers' ? '🔴 Canal Traqueurs' :
             activeTab === 'hunted' ? '🟢 Canal Recherchés' :
             activeTab === 'broadcast' ? '📢 Message général' :
             selectedPlayer ? `💬 Privé — ${selectedPlayer.nickname}` : '💬 Messages privés'}
          </span>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {messages.length === 0 && (
            <div className="text-center text-gray-600 py-8 text-sm">
              Aucun message dans ce canal
            </div>
          )}
          {messages.map(msg => {
            const isGM = !!msg.sender_profile_id
            const player = players.find(p => p.id === msg.sender_player_id)
            return (
              <div key={msg.id} className={cn('flex gap-2 items-start', isGM ? 'flex-row-reverse' : '')}>
                <div className={cn(
                  'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0',
                  isGM ? 'bg-accent-blue/30 text-accent-blue' : 
                  player?.team === 'trackers' ? 'bg-tracker/30 text-tracker-light' : 'bg-hunted/30 text-hunted-light'
                )}>
                  {isGM ? 'MJ' : (player?.nickname?.[0] ?? '?')}
                </div>
                <div className={cn('max-w-xs', isGM ? 'items-end' : 'items-start')}>
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-xs text-gray-500 font-medium">
                      {isGM ? 'Maître du jeu' : player?.nickname ?? 'Joueur'}
                    </span>
                    <span className="text-[10px] text-gray-600">{formatTime(msg.created_at)}</span>
                  </div>
                  <div className={cn(
                    'px-3 py-2 rounded-xl text-sm',
                    isGM
                      ? 'bg-accent-blue/20 text-white border border-accent-blue/20'
                      : 'bg-mirax-card text-gray-200 border border-mirax-border'
                  )}>
                    {msg.content}
                  </div>
                </div>
              </div>
            )
          })}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="p-4 border-t border-mirax-border bg-mirax-surface">
          {activeTab === 'private' && !selectedPlayer ? (
            <p className="text-center text-gray-500 text-sm">Sélectionnez un joueur pour lui envoyer un message privé</p>
          ) : (
            <form
              onSubmit={e => { e.preventDefault(); sendMessage() }}
              className="flex gap-2"
            >
              <input
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder="Écrire un message..."
                className="flex-1 px-3 py-2 rounded-lg border border-mirax-border bg-mirax-card text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-accent-blue text-sm"
                maxLength={2000}
              />
              <Button type="submit" size="icon" loading={sending} disabled={!input.trim()}>
                <Send className="w-4 h-4" />
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
