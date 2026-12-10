import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import {
  LayoutDashboard, Map, Users, MessageSquare, Lightbulb,
  Zap, BarChart3, Brain, GamepadIcon, LogOut, Bell,
  ChevronLeft, ChevronRight, Settings, Shield
} from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useGame } from '@/contexts/GameContext'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { ConfirmModal } from '@/components/ui/Modal'
import { NotificationPanel } from '@/components/NotificationPanel'

const navItems = [
  { to: '/gm',          icon: LayoutDashboard, label: 'Tableau de bord', end: true },
  { to: '/gm/games',    icon: GamepadIcon,      label: 'Parties' },
  { to: '/gm/map',      icon: Map,              label: 'Carte GPS' },
  { to: '/gm/players',  icon: Users,            label: 'Joueurs' },
  { to: '/gm/chat',     icon: MessageSquare,    label: 'Messages' },
  { to: '/gm/clues',    icon: Lightbulb,        label: 'Indices' },
  { to: '/gm/events',   icon: Zap,              label: 'Événements' },
  { to: '/gm/stats',    icon: BarChart3,        label: 'Statistiques' },
  { to: '/gm/ai',       icon: Brain,            label: 'Assistant IA' },
]

export function GamemasterLayout() {
  const { profile, signOut } = useAuth()
  const { activeGame, notifications, unreadMessages, unreadAlerts } = useGame()
  const navigate = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [showLogout, setShowLogout] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)

  const unreadCount = notifications.filter(n => !n.read).length

  async function handleLogout() {
    await signOut()
    navigate('/login')
  }

  return (
    <div className="flex h-screen bg-mirax-bg overflow-hidden">
      {/* Sidebar */}
      <aside className={cn(
        'flex flex-col bg-mirax-surface border-r border-mirax-border transition-all duration-300 relative',
        collapsed ? 'w-16' : 'w-60'
      )}>
        {/* Logo */}
        <div className={cn(
          'flex items-center border-b border-mirax-border px-4 h-14 flex-shrink-0',
          collapsed ? 'justify-center' : 'gap-3'
        )}>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="28" height="28" className="flex-shrink-0">
            <polygon points="32,4 56,18 56,46 32,60 8,46 8,18" fill="#0a0a0f" stroke="#3b82f6" strokeWidth="1.5"/>
            <line x1="32" y1="14" x2="32" y2="50" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round"/>
            <line x1="14" y1="32" x2="50" y2="32" stroke="#3b82f6" strokeWidth="1.5" strokeLinecap="round"/>
            <circle cx="32" cy="32" r="6" fill="none" stroke="#3b82f6" strokeWidth="2"/>
            <circle cx="32" cy="32" r="2" fill="#3b82f6"/>
          </svg>
          {!collapsed && <span className="font-bold text-white tracking-widest text-lg">MIRAX</span>}
        </div>

        {/* Partie active */}
        {activeGame && !collapsed && (
          <div className="mx-3 mt-3 p-3 rounded-lg bg-accent-blue/10 border border-accent-blue/20">
            <p className="text-xs text-gray-500 font-medium">PARTIE ACTIVE</p>
            <p className="text-sm font-semibold text-white truncate mt-0.5">{activeGame.name}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs text-green-400 font-medium">#{activeGame.code}</span>
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
          {navItems.map(({ to, icon: Icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => cn(
                'nav-item text-sm',
                isActive && 'active',
                collapsed && 'justify-center px-0'
              )}
              title={collapsed ? label : undefined}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {!collapsed && <span className="flex-1">{label}</span>}
              {!collapsed && label === 'Messages' && unreadMessages > 0 && (
                <Badge variant="info">{unreadMessages}</Badge>
              )}
              {!collapsed && label === 'Tableau de bord' && unreadAlerts > 0 && (
                <Badge variant="danger">{unreadAlerts}</Badge>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div className="border-t border-mirax-border p-2 space-y-1">
          {!collapsed && (
            <div className="px-3 py-2">
              <p className="text-xs text-gray-500">Connecté en tant que</p>
              <p className="text-sm font-medium text-white truncate">{profile?.display_name}</p>
            </div>
          )}
          <Button
            variant="ghost"
            size={collapsed ? 'icon' : 'sm'}
            onClick={() => setShowLogout(true)}
            className={cn('w-full text-red-400 hover:text-red-300 hover:bg-red-900/20', collapsed && 'mx-auto')}
          >
            <LogOut className="w-4 h-4" />
            {!collapsed && 'Déconnexion'}
          </Button>
        </div>

        {/* Toggle collapse */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute -right-3 top-16 w-6 h-6 bg-mirax-surface border border-mirax-border rounded-full flex items-center justify-center text-gray-400 hover:text-white transition-colors z-10"
        >
          {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
        </button>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="h-14 border-b border-mirax-border bg-mirax-surface flex items-center justify-between px-4 flex-shrink-0">
          <div className="flex items-center gap-3">
            {activeGame ? (
              <>
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-sm font-medium text-white">{activeGame.name}</span>
                <Badge variant="success" dot>En cours</Badge>
              </>
            ) : (
              <span className="text-sm text-gray-500">Aucune partie active</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowNotifications(!showNotifications)}
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center font-bold">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Button>
              {showNotifications && (
                <NotificationPanel onClose={() => setShowNotifications(false)} />
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {/* Modal déconnexion */}
      <ConfirmModal
        open={showLogout}
        onClose={() => setShowLogout(false)}
        onConfirm={handleLogout}
        title="Déconnexion"
        message="Voulez-vous vous déconnecter de MIRAX ?"
        confirmLabel="Se déconnecter"
        variant="danger"
      />
    </div>
  )
}
