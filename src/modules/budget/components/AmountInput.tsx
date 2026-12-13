type Props = { value: string; onChange: (value: string) => void; label?: string }

/** Montant signé. Le bouton ± sert aux claviers de téléphone, sans touche « moins ». */
export function AmountInput({ value, onChange, label }: Props) {
  const negative = /^\s*[-−]/.test(value)
  return (
    <span className="amount-input">
      <button type="button" className="sign" aria-label="Dépense (montant négatif)" aria-pressed={negative} onClick={() => onChange(negative ? value.replace(/^\s*[-−]/, '') : `-${value}`)}>
        ±
      </button>
      <input className="text-in amount" inputMode="decimal" aria-label={label} placeholder="−50" value={value} onChange={(e) => onChange(e.target.value)} />
    </span>
  )
}
