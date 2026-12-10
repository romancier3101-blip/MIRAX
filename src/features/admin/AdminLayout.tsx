import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { LayoutDashboard, GamepadIcon, Users, FileText, LogOut, Shield } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/Button'

const navItems = [
  { to: '/admin',       icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/admin/games', icon: GamepadIcon,      label: 'Parties' },
  { to: '/admin/users', icon: Users,            label: 'Utilisateurs' },
  { to: '/admin/logs',  icon: FileText,         label: 'Journaux' },
]

export function AdminLayout() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await signOut()
    navigate('/admin/login')
  }

  return (
    <div className="flex h-screen bg-mirax-bg">
      <aside className="w-56 bg-mirax-surface border-r border-red-700/30 flex flex-col">
        <div className="flex items-center gap-2 px-4 h-14 border-b border-red-700/30">
          <Shield className="w-5 h-5 text-red-400" />
          <span className="font-bold text-white text-sm">Admin MIRAX</span>
        </div>

        <nav className="flex-1 p-2 space-y-0.5">
          {navItems.map(({ to, icon: Icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => cn(
                'flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors',
                isActive
                  ? 'bg-red-900/30 text-red-300 border border-red-700/30'
                  : 'text-gray-400 hover:text-white hover:bg-mirax-hover'
              )}
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-red-700/30">
          {profile && (
            <p className="text-xs text-gray-500 px-2 mb-2">Admin : {profile.display_name}</p>
          )}
          <Button variant="ghost" size="sm" className="w-full text-red-400 hover:text-red-300" onClick={handleLogout}>
            <LogOut className="w-4 h-4" /> Déconnexion
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  )
}
