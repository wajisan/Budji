import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { DAY_ERROR, isDayValid } from '../../../shared/lib/day'
import type { LoanConfig } from '../model/types'
import { validateLoanConfig } from '../model/validation'
import { LoanPreview } from './LoanPreview'

export type LoanFormValue = LoanConfig & { name: string; assurance: string; jour: string }

type Props = {
  initial: LoanFormValue
  submitLabel: string
  extra?: ReactNode
  onSubmit: (value: LoanFormValue) => void
}

type FieldKey = keyof LoanFormValue

const FIELDS: { key: FieldKey; label: string; type?: 'month'; inputMode?: 'decimal' | 'numeric'; placeholder?: string }[] = [
  { key: 'name', label: 'Nom du crédit', placeholder: 'Maison' },
  { key: 'credit', label: 'Montant emprunté (€)', inputMode: 'decimal', placeholder: '200 000' },
  { key: 'taux', label: 'Taux annuel (%)', inputMode: 'decimal', placeholder: '3,5' },
  { key: 'mois', label: 'Durée (mois)', inputMode: 'numeric', placeholder: '300' },
  { key: 'firstDate', label: 'Première mensualité', type: 'month' },
  { key: 'mensualiteInput', label: 'Mensualité imposée (facultatif)', inputMode: 'decimal', placeholder: 'Calculée si vide' },
  { key: 'assurance', label: 'Assurance (€ par mois, facultatif)', inputMode: 'decimal', placeholder: '0' },
  { key: 'jour', label: 'Jour du prélèvement (facultatif)', inputMode: 'numeric', placeholder: '1–31' },
]

/** Saisie des paramètres d'un crédit ; n'enregistre rien tant que ce n'est pas valide. */
export function LoanForm({ initial, submitLabel, extra, onSubmit }: Props) {
  const [value, setValue] = useState(initial)
  const [touched, setTouched] = useState(false)
  const validation = useMemo(() => {
    if (!value.name.trim()) return { ok: false as const, message: 'Indiquez un nom pour ce crédit.' }
    if (!isDayValid(value.jour)) return { ok: false as const, message: DAY_ERROR }
    return validateLoanConfig(value)
  }, [value])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setTouched(true)
    if (validation.ok) onSubmit({ ...value, name: value.name.trim() })
  }

  return (
    <div className="loan-form">
    <form className="form" onSubmit={submit} noValidate>
      {FIELDS.map((field) => (
        <label key={field.key} className="form-field">
          <span className="label">{field.label}</span>
          <input
            className="text-in"
            type={field.type ?? 'text'}
            inputMode={field.inputMode}
            placeholder={field.placeholder}
            value={value[field.key]}
            onChange={(e) => setValue((v) => ({ ...v, [field.key]: e.target.value }))}
          />
        </label>
      ))}
      {extra}
      {(touched || !isDayValid(value.jour)) && !validation.ok && <p className="notice" role="alert">{validation.message}</p>}
      <button type="submit" className="btn-primary" disabled={!isDayValid(value.jour)}>{submitLabel}</button>
    </form>
    <LoanPreview value={value} />
    </div>
  )
}
