import { useEffect, useState } from 'react'

// Le tracé ne s'anime qu'au lancement de l'app, pas à chaque changement d'écran.
let launched = false

/** Logo : un N qui monte, en segments droits. */
export function Logo({ size = 32 }: { size?: number }) {
  const [draw] = useState(() => !launched)
  useEffect(() => {
    launched = true
  }, [])
  return (
    <svg className={draw ? 'logo draw' : 'logo'} aria-hidden="true" width={size} height={size} viewBox="0 0 200 200">
      <rect x="2" y="2" width="196" height="196" rx="45" />
      <path d="M46 140H58L86 92L116 116L144 60H156" pathLength="1" />
    </svg>
  )
}
