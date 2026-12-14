import { useEffect, useId, type ReactNode } from 'react'
import { CloseIcon } from './Icons'

type Props = {
  title: string
  onClose: () => void
  /** Bas de feuille : bouton principal, actions. */
  footer?: ReactNode
  /** Panneau à droite en vue large (plein écran sur mobile) ; un clic à côté le ferme. */
  side?: boolean
  children: ReactNode
}

/** Feuille plein écran (édition), fermée par la croix ou Échap. */
export function Sheet({ title, onClose, footer, side = false, children }: Props) {
  const titleId = useId()
  useEscape(onClose)
  useBodyScrollLock()
  return (
    <div className={side ? 'sheet-backdrop side-sheet' : 'sheet-backdrop'} onClick={side ? (event) => event.target === event.currentTarget && onClose() : undefined}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="head">
          <h1 id={titleId}>{title}</h1>
          <button type="button" className="icon-btn" aria-label="Fermer" onClick={onClose}>
            <CloseIcon size={24} />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
        {footer}
      </div>
    </div>
  )
}

export function useEscape(onEscape: () => void): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onEscape()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onEscape])
}

export function useBodyScrollLock(): void {
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])
}
