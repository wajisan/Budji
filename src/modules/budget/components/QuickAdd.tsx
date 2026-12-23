import { useEffect, useRef, useState, type FormEvent } from 'react'
import { saveLine } from '../model/actions'
import { isDraftEmpty } from '../model/bills'
import type { DraftBill } from '../model/types'

type Props = {
  folder: string
  name: string
  open: boolean
  onClose: () => void
  /** Types « spéciaux » : TJM, crédit, sous-dossier. */
  onSpecial: () => void
}

/** Saisie directe en tête d'un dossier : type, libellé, montant, Entrée. Le type donne le signe. */
export function QuickAdd({ folder, name, open, onClose, onSpecial }: Props) {
  const [type, setType] = useState<'expense' | 'income'>('expense')
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const draft: DraftBill = { type, label, amount }

  useEffect(() => {
    if (open) input.current?.focus({ preventScroll: true })
  }, [open])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (isDraftEmpty(draft)) return
    saveLine(undefined, draft, folder)
    setLabel('')
    setAmount('')
    input.current?.focus()
  }

  return (
    <div className="slide" data-open={open} inert={!open}>
      <div>
        <form className="quick-add" aria-label={`Nouvelle ligne dans ${name}`} onSubmit={submit} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
          <select
            className="text-in"
            aria-label="Type"
            value={type}
            onChange={(e) => {
              if (e.target.value === 'special') onSpecial()
              else setType(e.target.value as typeof type)
            }}
          >
            <option value="expense">Dépense</option>
            <option value="income">Revenu</option>
            <option value="special">Spécial…</option>
          </select>
          <input ref={input} className="text-in label-in" aria-label="Libellé" placeholder="Libellé" value={label} onChange={(e) => setLabel(e.target.value)} />
          <input className="text-in amount" inputMode="decimal" aria-label="Montant par mois en euros" placeholder="0 €" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <button type="submit" className="btn-add" disabled={isDraftEmpty(draft)}>Ajouter</button>
        </form>
      </div>
    </div>
  )
}
