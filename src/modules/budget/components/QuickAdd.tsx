import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { saveLine } from '../model/actions'
import { isDraftEmpty } from '../model/bills'
import type { DraftBill } from '../model/types'
import { AmountInput } from './AmountInput'

type Props = {
  folder: string
  name: string
  /** Place le curseur à l'ouverture (ajout demandé sur un sous-dossier). */
  autoFocus?: boolean
  onDaily: () => void
  loanTo: string
}

/** Saisie directe au pied d'un dossier : libellé, montant signé, Entrée. */
export function QuickAdd({ folder, name, autoFocus, onDaily, loanTo }: Props) {
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const draft: DraftBill = { type: 'amount', label, amount }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (isDraftEmpty(draft)) return
    saveLine(undefined, draft, folder)
    setLabel('')
    setAmount('')
    input.current?.focus()
  }

  return (
    <form className="quick-add" aria-label={`Nouvelle ligne dans ${name}`} onSubmit={submit}>
      <input ref={input} className="text-in" autoFocus={autoFocus} aria-label="Libellé" placeholder="Nouvelle ligne" value={label} onChange={(e) => setLabel(e.target.value)} />
      <AmountInput label="Montant, négatif pour une dépense" value={amount} onChange={setAmount} />
      <button type="submit" className="btn-add" disabled={isDraftEmpty(draft)}>Ajouter</button>
      <span className="quick-more">
        <button type="button" onClick={onDaily}>TJM</button>
        <Link to={loanTo}>Crédit</Link>
      </span>
    </form>
  )
}
