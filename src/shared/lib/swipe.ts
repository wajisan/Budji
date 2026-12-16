import { useEffect } from 'react'
import { useNavigate } from 'react-router'

export type SwipePoint = { x: number; y: number; time: number }

const DISTANCE = 60
const MAX_MS = 600
/** Bord gauche laissé au geste « retour » du téléphone. */
const EDGE = 24

/** Balayage franc de gauche à droite : assez long, assez rapide, surtout horizontal. */
export function isSwipeRight(from: SwipePoint, to: SwipePoint): boolean {
  const dx = to.x - from.x
  return from.x >= EDGE && to.time - from.time <= MAX_MS && dx >= DISTANCE && dx >= Math.abs(to.y - from.y) * 1.5
}

/**
 * Au doigt, un balayage de gauche à droite mène à `to` (rien si absent), comme la flèche de retour.
 * Ignoré sur un champ de saisie, à plusieurs doigts, ou quand une feuille ou une confirmation est ouverte.
 */
export function useSwipeBack(to: string | undefined): void {
  const navigate = useNavigate()
  useEffect(() => {
    if (to === undefined) return
    let start: SwipePoint | null = null
    const point = (event: TouchEvent): SwipePoint => ({ x: event.changedTouches[0].clientX, y: event.changedTouches[0].clientY, time: event.timeStamp })
    const onStart = (event: TouchEvent) => {
      const blocked = event.touches.length > 1 || (event.target as Element).closest('input, select, textarea') || document.querySelector('[aria-modal="true"]')
      start = blocked ? null : point(event)
    }
    const onEnd = (event: TouchEvent) => {
      const from = start
      start = null
      if (from && isSwipeRight(from, point(event))) navigate(to)
    }
    // Le navigateur annule le toucher quand il prend la main : défilement, ou glisser d'une ligne après un appui long.
    const onCancel = () => {
      start = null
    }
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchend', onEnd, { passive: true })
    window.addEventListener('touchcancel', onCancel, { passive: true })
    return () => {
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onCancel)
    }
  }, [to, navigate])
}
