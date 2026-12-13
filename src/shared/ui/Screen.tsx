import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { BackIcon } from './Icons'
import { ThemeButton } from './ThemeButton'

type Props = {
  title: string
  /** Page secondaire : chemin de retour de la flèche. */
  back?: string
  /** Devant le titre : la marque, sur l'écran d'accueil mobile. */
  lead?: ReactNode
  /** Actions propres à l'écran, avant le bouton de thème. */
  actions?: ReactNode
  children?: ReactNode
}

export function Screen({ title, back, lead, actions, children }: Props) {
  return (
    <main className="screen">
      <header className="head">
        <div className="head-side">
          {back && (
            <Link to={back} className="icon-btn back" aria-label="Retour">
              <BackIcon size={24} />
            </Link>
          )}
          {lead}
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
