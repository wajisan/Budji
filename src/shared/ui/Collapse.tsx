import { useId, useState, type ReactNode } from 'react'
import { ChevronDown } from './Icons'

/** Section repliable, fermée par défaut. */
export function Collapse({ title, defaultOpen = false, children }: { title: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen)
  const bodyId = useId()
  return (
    <section>
      <button type="button" className="collapse-head" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((v) => !v)}>
        {title}
        <ChevronDown size={20} />
      </button>
      {open && <div id={bodyId} className="collapse-body">{children}</div>}
    </section>
  )
}
