import { useState } from 'react'
import { DAY_ERROR, parseDay } from '../../../shared/lib/day'

type Props = {
  /** Éléments cochés (lignes et dossiers). */
  count: number
  /** Lignes cochées : seules elles prennent un jour. */
  lines: number
  /** Texte quand rien n'est coché. */
  hint: string
  onDay: (day: number) => void
  onRemove: () => void
}

/** Actions du mode « Gérer » sur la sélection : un jour de prélèvement commun, ou la suppression. */
export function ManageBar({ count, lines, hint, onDay, onRemove }: Props) {
  const [day, setDay] = useState('')
  const value = parseDay(day.trim())
  return (
    <div className="manage-bar" role="toolbar" aria-label="Sélection">
      <span className="small">{count === 0 ? hint : `${count} sélectionné${count > 1 ? 's' : ''}`}</span>
      <form
        className="manage-day"
        onSubmit={(event) => {
          event.preventDefault()
          if (value === undefined || lines === 0) return
          onDay(value)
          setDay('')
        }}
      >
        <input
          className="text-in"
          inputMode="numeric"
          placeholder="Jour"
          aria-label="Jour de prélèvement commun (1 à 31)"
          aria-invalid={day.trim() !== '' && value === undefined}
          title={DAY_ERROR}
          value={day}
          onChange={(event) => setDay(event.target.value)}
        />
        <button type="submit" className="btn-add" disabled={lines === 0 || value === undefined}>Mettre ce jour</button>
      </form>
      <button type="button" className="link-btn danger" disabled={count === 0} onClick={onRemove}>Supprimer</button>
    </div>
  )
}
