import { useState, type FormEvent } from 'react'
import { FolderOptions } from './FolderOptions'
import { addBill, addNotebook } from '../model/actions'
import { parseDay } from '../../../shared/lib/day'
import { toBill } from '../model/bills'
import { flatten } from '../model/tree'
import type { Notebook } from '../model/types'
import { useEntityId } from '../model/useEntity'

/** Ajoute une dépense mensuelle datée dans un dossier. */
export function PrelevementForm({ notebooks }: { notebooks: readonly Notebook[] }) {
  const entity = useEntityId()
  const rows = flatten(notebooks)
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  const [day, setDay] = useState('')
  const [picked, setPicked] = useState('')
  // Proposé par défaut : le premier dossier qui a déjà des prélèvements.
  const usual = rows.find((row) => row.notebook.bills.some((b) => b.day !== undefined && b.value < 0)) ?? rows[0]
  const folder = (rows.find((row) => row.notebook.id === picked) ?? usual)?.notebook

  const bill = toBill('expense', label.trim(), amount, { day: parseDay(day) })
  const ready = label.trim() !== '' && bill.value !== 0 && bill.day !== undefined

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!ready) return
    addBill(folder?.id ?? addNotebook(entity).id, bill)
    setLabel('')
    setAmount('')
    setDay('')
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h2>Nouveau prélèvement</h2>
      <label className="form-field">
        <span className="label">Libellé</span>
        <input className="text-in" placeholder="Netflix, assurance…" value={label} onChange={(e) => setLabel(e.target.value)} />
      </label>
      <div className="pair">
        <label className="form-field">
          <span className="label">Montant par mois (€)</span>
          <input className="text-in" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="form-field">
          <span className="label">Jour du mois</span>
          <input className="text-in" inputMode="numeric" placeholder="1–31" value={day} onChange={(e) => setDay(e.target.value)} />
        </label>
      </div>
      {rows.length > 0 && (
        <label className="form-field">
          <span className="label">Dossier</span>
          <select className="text-in" value={folder?.id} onChange={(e) => setPicked(e.target.value)}>
            <FolderOptions rows={rows} />
          </select>
        </label>
      )}
      <button type="submit" className="btn-primary" disabled={!ready}>Ajouter le prélèvement</button>
    </form>
  )
}
