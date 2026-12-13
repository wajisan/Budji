type Props = { checked: boolean; label: string; onChange: () => void }

/** Interrupteur marche / arrêt. */
export function Switch({ checked, label, onChange }: Props) {
  return (
    <button type="button" role="switch" className="switch" aria-checked={checked} onClick={onChange}>
      <span className="switch-track" aria-hidden="true" />
      {label}
    </button>
  )
}
