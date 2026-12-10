import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import { LoadingScreen } from './components/LoadingScreen'

// Pages publiques
import { LoginPage } from './features/auth/LoginPage'
import { RegisterPage } from './features/auth/RegisterPage'
import { JoinGamePage } from './features/game/JoinGamePage'

// Espace maître du jeu
import { GamemasterLayout } from './features/game/GamemasterLayout'
import { DashboardPage } from './features/game/DashboardPage'
import { GamesListPage } from './features/game/GamesListPage'
import { CreateGamePage } from './features/game/CreateGamePage'
import { GameDetailPage } from './features/game/GameDetailPage'
import { MapPage } from './features/map/MapPage'
import { PlayersPage } from './features/players/PlayersPage'
import { ChatPage } from './features/chat/ChatPage'
import { CluesPage } from './features/clues/CluesPage'
import { EventsPage } from './features/events/EventsPage'
import { StatsPage } from './features/stats/StatsPage'
import { AIAssistPage } from './features/ai/AIAssistPage'

// Espace joueur
import { PlayerLayout } from './features/players/PlayerLayout'
import { PlayerDashboardPage } from './features/players/PlayerDashboardPage'
import { PlayerMapPage } from './features/players/PlayerMapPage'
import { PlayerChatPage } from './features/players/PlayerChatPage'
import { PlayerCluesPage } from './features/players/PlayerCluesPage'

// Espace admin
import { AdminLayout } from './features/admin/AdminLayout'
import { AdminDashboardPage } from './features/admin/AdminDashboardPage'
import { AdminGamesPage } from './features/admin/AdminGamesPage'
import { AdminUsersPage } from './features/admin/AdminUsersPage'
import { AdminLogsPage } from './features/admin/AdminLogsPage'
import { AdminLoginPage } from './features/admin/AdminLoginPage'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

function RequireAdmin({ children }: { children: React.ReactNode }) {
  const { isAdmin, loading } = useAuth()
  if (loading) return <LoadingScreen />
  if (!isAdmin) return <Navigate to="/admin/login" replace />
  return <>{children}</>
}

export default function App() {
  const { loading } = useAuth()
  if (loading) return <LoadingScreen />

  return (
    <Routes>
      {/* Pages publiques */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/join" element={<JoinGamePage />} />
      <Route path="/join/:code" element={<JoinGamePage />} />

      {/* Espace joueur (accès par session token) */}
      <Route path="/play" element={<PlayerLayout />}>
        <Route index element={<PlayerDashboardPage />} />
        <Route path="map" element={<PlayerMapPage />} />
        <Route path="chat" element={<PlayerChatPage />} />
        <Route path="clues" element={<PlayerCluesPage />} />
      </Route>

      {/* Espace maître du jeu */}
      <Route path="/gm" element={<RequireAuth><GamemasterLayout /></RequireAuth>}>
        <Route index element={<DashboardPage />} />
        <Route path="games" element={<GamesListPage />} />
        <Route path="games/new" element={<CreateGamePage />} />
        <Route path="games/:id" element={<GameDetailPage />} />
        <Route path="map" element={<MapPage />} />
        <Route path="players" element={<PlayersPage />} />
        <Route path="chat" element={<ChatPage />} />
        <Route path="clues" element={<CluesPage />} />
        <Route path="events" element={<EventsPage />} />
        <Route path="stats" element={<StatsPage />} />
        <Route path="ai" element={<AIAssistPage />} />
      </Route>

      {/* Espace admin */}
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
        <Route index element={<AdminDashboardPage />} />
        <Route path="games" element={<AdminGamesPage />} />
        <Route path="users" element={<AdminUsersPage />} />
        <Route path="logs" element={<AdminLogsPage />} />
      </Route>

      {/* 404 */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
