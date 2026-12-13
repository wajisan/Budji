import { useState, type FormEvent } from 'react'
import { monthLabel, type MonthView } from '../../cra'
import { addBill, addNotebook } from '../model/actions'
import { parseDay, toBill } from '../model/bills'
import { CATEGORIES } from '../model/categories'
import { flatten } from '../model/tree'
import type { Notebook } from '../model/types'

/** Ajoute une dépense datée dans un dossier. Une échéance non mensuelle part du mois affiché. */
export function PrelevementForm({ notebooks, view }: { notebooks: readonly Notebook[]; view: MonthView }) {
  const rows = flatten(notebooks)
  const [label, setLabel] = useState('')
  const [amount, setAmount] = useState('')
  const [day, setDay] = useState('')
  const [period, setPeriod] = useState<'month' | 'quarter' | 'year'>('month')
  const [category, setCategory] = useState('Abonnements')
  const [picked, setPicked] = useState('')
  // Proposé par défaut : le premier dossier qui a déjà des prélèvements.
  const usual = rows.find((row) => row.notebook.bills.some((b) => b.day !== undefined && b.value < 0)) ?? rows[0]
  const folder = (rows.find((row) => row.notebook.id === picked) ?? usual)?.notebook

  const bill = toBill('expense', label.trim(), amount, {
    category,
    day: parseDay(day),
    ...(period === 'month' ? {} : { period, due: view.month + 1 }),
  })
  const ready = label.trim() !== '' && bill.value !== 0 && bill.day !== undefined

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!ready) return
    addBill(folder?.id ?? addNotebook().id, bill)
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
          <span className="label">Montant (€)</span>
          <input className="text-in" inputMode="decimal" placeholder="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </label>
        <label className="form-field">
          <span className="label">Jour du mois</span>
          <input className="text-in" inputMode="numeric" placeholder="1–31" value={day} onChange={(e) => setDay(e.target.value)} />
        </label>
      </div>
      <label className="form-field">
        <span className="label">Récurrence</span>
        <select className="text-in" value={period} onChange={(e) => setPeriod(e.target.value as typeof period)}>
          <option value="month">Mensuel</option>
          <option value="quarter">Trimestriel, dès {monthLabel(view).toLowerCase()}</option>
          <option value="year">Annuel, en {monthLabel(view).toLowerCase()}</option>
        </select>
      </label>
      <label className="form-field">
        <span className="label">Catégorie</span>
        <select className="text-in" value={category} onChange={(e) => setCategory(e.target.value)}>
          {CATEGORIES.expense.map((name) => <option key={name}>{name}</option>)}
        </select>
      </label>
      {rows.length > 0 && (
        <label className="form-field">
          <span className="label">Dossier</span>
          <select className="text-in" value={folder?.id} onChange={(e) => setPicked(e.target.value)}>
            {rows.map(({ notebook, depth }) => (
              <option key={notebook.id} value={notebook.id}>{'  '.repeat(depth) + (notebook.name || 'Sans titre')}</option>
            ))}
          </select>
        </label>
      )}
      <button type="submit" className="btn-primary" disabled={!ready}>Ajouter le prélèvement</button>
    </form>
  )
}
