import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useBodyScrollLock, useEscape } from './Sheet'

export type ConfirmOptions = {
  title: string
  message?: string
  confirmLabel?: string
  /** Action destructive : bouton de confirmation en rouge sobre. */
  danger?: boolean
}

type Ask = (options: ConfirmOptions) => Promise<boolean>
const ConfirmContext = createContext<Ask | null>(null)

/** `if (await confirm({ title: 'Supprimer ?', danger: true })) …` */
export function useConfirm(): Ask {
  const ask = useContext(ConfirmContext)
  if (!ask) throw new Error('useConfirm doit être utilisé sous <ConfirmProvider>')
  return ask
}

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void }

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null)
  const ask = useCallback<Ask>((options) => new Promise((resolve) => setPending({ ...options, resolve })), [])
  const close = useCallback(
    (ok: boolean) => {
      pending?.resolve(ok)
      setPending(null)
    },
    [pending],
  )
  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {pending && <Dialog {...pending} onClose={close} />}
    </ConfirmContext.Provider>
  )
}

function Dialog({ title, message, confirmLabel = 'Confirmer', danger, onClose }: ConfirmOptions & { onClose: (ok: boolean) => void }) {
  const titleId = useId()
  const textId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const cancel = useCallback(() => onClose(false), [onClose])
  useEscape(cancel)
  useBodyScrollLock()
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    cancelRef.current?.focus()
    return () => opener?.focus?.()
  }, [])

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && cancel()}>
      <div role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={message ? textId : undefined} className="dialog">
        <h2 id={titleId} className="dialog-title">{title}</h2>
        {message && <p id={textId} className="dialog-text">{message}</p>}
        <div className="dialog-actions">
          <button ref={cancelRef} type="button" className="link-btn" onClick={cancel}>Annuler</button>
          <button type="button" className={danger ? 'dialog-confirm danger' : 'dialog-confirm'} onClick={() => onClose(true)}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}
