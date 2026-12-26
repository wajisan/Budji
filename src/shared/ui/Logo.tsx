import { useEffect, useState } from 'react'

// Le tracé ne s'anime qu'au lancement de l'app, pas à chaque changement d'écran.
let launched = false

/** Logo : une pièce, traversée par la courbe qui monte. */
export function Logo({ size = 32 }: { size?: number }) {
  const [draw] = useState(() => !launched)
  useEffect(() => {
    launched = true
  }, [])
  return (
    <svg className={draw ? 'logo draw' : 'logo'} aria-hidden="true" width={size} height={size} viewBox="0 0 64 64">
      <rect width="64" height="64" rx="15" />
      <g transform="translate(32 32) scale(0.9756) translate(-32 -32)">
        <circle cx="32" cy="32" r="20.5" />
        <path d="M20.5 39.5L28 30L35 35L43.5 23.5" pathLength="1" />
      </g>
    </svg>
  )
}
