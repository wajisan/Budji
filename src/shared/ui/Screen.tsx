import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { themeStore, toggleTheme } from '../theme/theme'
import { BackIcon, MoonIcon, SunIcon } from './Icons'

type Props = {
  title: string
  /** Page secondaire : chemin de retour de la flèche. */
  back?: string
  /** Actions propres à l'écran, avant le bouton de thème. */
  actions?: ReactNode
  children?: ReactNode
}

export function Screen({ title, back, actions, children }: Props) {
  return (
    <main className="screen">
      <header className="head">
        <div className="head-side">
          {back && (
            <Link to={back} className="icon-btn back" aria-label="Retour">
              <BackIcon size={24} />
            </Link>
          )}
          <h1>{title}</h1>
        </div>
        <div className="head-side">
          {actions}
          <ThemeButton />
        </div>
      </header>
      {children}
    </main>
  )
}

function ThemeButton() {
  const dark = themeStore.use() === 'dark'
  return (
    <button type="button" className="icon-btn" aria-label={dark ? 'Thème clair' : 'Thème sombre'} onClick={toggleTheme}>
      {dark ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}
