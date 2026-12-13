import type { ReactNode } from 'react'

type Option<T extends string> = { value: T; label: ReactNode; ariaLabel?: string }

/** Choix exclusif entre quelques options (boutons `aria-pressed`). */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: readonly Option<T>[]; onChange: (value: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-label={option.ariaLabel} aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
          {option.label}
        </button>
      ))}
    </div>
  )
}
