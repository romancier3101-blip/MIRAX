import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date) {
  return format(new Date(date), 'dd/MM/yyyy HH:mm', { locale: fr })
}

export function formatTime(date: string | Date) {
  return format(new Date(date), 'HH:mm:ss', { locale: fr })
}

export function timeAgo(date: string | Date) {
  return formatDistanceToNow(new Date(date), { locale: fr, addSuffix: true })
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}min`
  if (m === 0) return `${h}h`
  return `${h}h${m.toString().padStart(2, '0')}`
}

export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)}m`
  return `${(meters / 1000).toFixed(1)}km`
}

// Calcule la distance en mètres entre deux coordonnées GPS (formule Haversine)
export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000 // rayon de la Terre en mètres
  const phi1 = (lat1 * Math.PI) / 180
  const phi2 = (lat2 * Math.PI) / 180
  const dphi = ((lat2 - lat1) * Math.PI) / 180
  const dlambda = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dphi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dlambda / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// Génère une couleur cohérente pour un pseudonyme
export function nicknameColor(nickname: string): string {
  let hash = 0
  for (let i = 0; i < nickname.length; i++) {
    hash = nickname.charCodeAt(i) + ((hash << 5) - hash)
  }
  const hue = Math.abs(hash) % 360
  return `hsl(${hue}, 60%, 60%)`
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str
  return str.slice(0, maxLength - 3) + '...'
}

// Vérifie si une position GPS est suspecte (trop rapide)
export function isPositionSuspicious(
  prev: { lat: number; lng: number; recorded_at: string } | null,
  next: { lat: number; lng: number; recorded_at: string }
): { suspicious: boolean; reason?: string } {
  if (!prev) return { suspicious: false }

  const dist = haversineDistance(prev.lat, prev.lng, next.lat, next.lng)
  const timeDiffMs = new Date(next.recorded_at).getTime() - new Date(prev.recorded_at).getTime()
  const timeDiffSec = timeDiffMs / 1000

  if (timeDiffSec <= 0) return { suspicious: false }

  const speedMs = dist / timeDiffSec // m/s
  const speedKmh = speedMs * 3.6

  // Plus de 120 km/h = véhicule très rapide, suspect pour un jeu de traque à pied/vélo
  if (speedKmh > 120) {
    return { suspicious: true, reason: `Vitesse suspecte : ${Math.round(speedKmh)} km/h` }
  }

  // Saut de plus de 2km en moins de 10 secondes
  if (dist > 2000 && timeDiffSec < 10) {
    return { suspicious: true, reason: `Téléportation détectée : ${formatDistance(dist)}` }
  }

  return { suspicious: false }
}
