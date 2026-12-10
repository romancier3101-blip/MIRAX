import { useState, useEffect, useRef } from 'react'
import { useOutletContext } from 'react-router-dom'
import { Send } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { ChatMessage, ChatChannel } from '@/types'
import { usePlayerSession } from '@/hooks/usePlayerSession'
import { formatTime } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { miraxToast } from '@/components/ui/Toast'
import { cn } from '@/lib/utils'

export function PlayerChatPage() {
  const { player, session } = useOutletContext<ReturnType<typeof usePlayerSession>>()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [channel, setChannel] = useState<'team' | 'gm'>('team')
  const [sending, setSending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  const teamChannel: ChatChannel = player?.team === 'trackers' ? 'trackers' : 'hunted'

  useEffect(() => {
    if (!session) return
    loadMessages()

    const sub = supabase.channel(`pchat-${session.game_id}-${channel}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `game_id=eq.${session.game_id}` },
        (payload) => {
          const msg = payload.new as ChatMessage
          const relevant =
            (channel === 'team' && msg.channel === teamChannel) ||
            (channel === 'gm' && (
              (msg.channel === 'private_from_gm' && msg.recipient_player_id === session.player_id) ||
              (msg.channel === 'private_to_gm' && msg.sender_player_id === session.player_id) ||
              msg.channel === 'gamemaster_broadcast'
            ))
          if (relevant) {
            setMessages(prev => [...prev.slice(-299), msg])
            setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
          }
        })
      .subscribe()

    return () => { supabase.removeChannel(sub) }
  }, [session?.game_id, channel, player?.team])

  async function loadMessages() {
    if (!session || !player) return

    let query = supabase.from('chat_messages').select('*').eq('game_id', session.game_id)

    if (channel === 'team') {
      query = query.eq('channel', teamChannel)
    } else {
      query = query.or(
        `and(channel.eq.private_from_gm,recipient_player_id.eq.${session.player_id}),` +
        `and(channel.eq.private_to_gm,sender_player_id.eq.${session.player_id}),` +
        `channel.eq.gamemaster_broadcast`
      )
    }

    const { data } = await query.order('created_at', { ascending: true }).limit(50)
    if (data) {
      setMessages(data as ChatMessage[])
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
    }
  }

  async function sendMessage() {
    if (!input.trim() || !session || !player) return
    setSending(true)

    const { error } = await supabase.from('chat_messages').insert({
      game_id: session.game_id,
      sender_player_id: session.player_id,
      channel: channel === 'team' ? teamChannel : 'private_to_gm',
      content: input.trim(),
      is_system_message: false,
    })

    setSending(false)
    if (error) {
      miraxToast('error', 'Impossible d\'envoyer le message')
    } else {
      setInput('')
    }
  }

  if (!player) return null

  const teamLabel = player.team === 'trackers' ? 'Traqueurs' : 'Recherchés'
  const teamColor = player.team === 'trackers' ? 'text-tracker-light' : 'text-hunted-light'

  return (
    <div className="flex flex-col h-full">
      {/* Onglets */}
      <div className="flex border-b border-mirax-border">
        {[
          { id: 'team', label: `Équipe (${teamLabel})` },
          { id: 'gm',   label: 'Maître du jeu' },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setChannel(tab.id as 'team' | 'gm')}
            className={cn(
              'flex-1 py-3 text-sm font-medium border-b-2 transition-colors',
              channel === tab.id
                ? `border-current ${teamColor}`
                : 'border-transparent text-gray-500 hover:text-gray-300'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <p className="text-center text-gray-600 text-sm py-8">Aucun message</p>
        )}
        {messages.map(msg => {
          const isMe = msg.sender_player_id === session?.player_id
          const isGM = !!msg.sender_profile_id || msg.channel === 'private_from_gm' || msg.channel === 'gamemaster_broadcast'
          return (
            <div key={msg.id} className={cn('flex gap-2', isMe ? 'flex-row-reverse' : '')}>
              <div className={cn(
                'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0',
                isGM ? 'bg-accent-blue/30 text-accent-blue' : 
                player.team === 'trackers' ? 'bg-tracker/30 text-tracker-light' : 'bg-hunted/30 text-hunted-light'
              )}>
                {isGM ? 'MJ' : msg.content[0]?.toUpperCase() ?? '?'}
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-1">
                  {isGM ? 'Maître du jeu' : isMe ? 'Vous' : '...'} · {formatTime(msg.created_at)}
                </p>
                <div className={cn(
                  'px-3 py-2 rounded-xl text-sm max-w-xs',
                  isMe
                    ? player.team === 'trackers' ? 'bg-tracker/20 border border-tracker/30 text-white' : 'bg-hunted/20 border border-hunted/30 text-white'
                    : isGM ? 'bg-accent-blue/20 border border-accent-blue/20 text-white'
                    : 'bg-mirax-card border border-mirax-border text-gray-200'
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
      <div className="p-4 border-t border-mirax-border">
        <form onSubmit={e => { e.preventDefault(); sendMessage() }} className="flex gap-2">
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={channel === 'team' ? 'Message à l\'équipe...' : 'Message au maître du jeu...'}
            className="flex-1 px-3 py-2 rounded-lg border border-mirax-border bg-mirax-card text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-accent-blue text-sm"
            maxLength={2000}
          />
          <Button type="submit" size="icon" loading={sending} disabled={!input.trim()}>
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  )
}
