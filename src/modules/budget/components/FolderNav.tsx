import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { fmtSigned } from '../../../shared/lib/format'
import { ChevronDown, ChevronRight, PlusIcon } from '../../../shared/ui/Icons'
import { useMonth } from '../../cra'
import { addNotebook } from '../model/actions'
import { notebooksStore } from '../model/storage'
import { childrenOf, flatten, folderTotal, grandTotal } from '../model/tree'
import type { Notebook } from '../model/types'
import { useResolvedNotebooks } from '../model/useResolved'
import { NotebookSheet } from './NotebookSheet'
import '../budget.css'

/** Arborescence des dossiers de la barre latérale, chacun avec son reste du mois. */
export function FolderNav() {
  const [view] = useMonth()
  const notebooks = useResolvedNotebooks(view)
  const stored = notebooksStore.use()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const [created, setCreated] = useState<string | null>(null)

  const rows = flatten(notebooks)
  const current = pathname === '/budget' ? (params.get('dossier') ?? rows[0]?.notebook.id) : undefined
  const opened = stored.find((n) => n.id === created)

  const toggle = (id: string) =>
    setClosed((previous) => {
      const next = new Set(previous)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const add = () => {
    const { id } = addNotebook()
    setCreated(id)
    navigate(`/budget?dossier=${id}`)
  }

  const branch = (folder: Notebook, depth: number) => {
    const children = childrenOf(notebooks, folder.id)
    const open = !closed.has(folder.id)
    const name = folder.name || 'Sans titre'
    return (
      <li key={folder.id}>
        <div className={folder.countMe ? 'folder' : 'folder excluded'} data-current={folder.id === current || undefined} style={{ paddingLeft: depth * 16 }}>
          {children.length > 0 ? (
            <button type="button" className="folder-toggle" aria-expanded={open} aria-label={`Sous-dossiers de ${name}`} onClick={() => toggle(folder.id)}>
              {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          ) : (
            <span className="folder-toggle" />
          )}
          <Link to={`/budget?dossier=${folder.id}`} aria-current={folder.id === current ? 'true' : undefined}>
            <span className="folder-name">{name}</span>
            {folder.bills.some((bill) => bill.daily) && <span className="tag">TJM</span>}
            {folder.bills.some((bill) => bill.linked) && <span className="tag">Crédit</span>}
            <span className="num">{fmtSigned(folderTotal(notebooks, folder))}</span>
          </Link>
        </div>
        {children.length > 0 && open && <ul>{children.map((child) => branch(child, depth + 1))}</ul>}
      </li>
    )
  }

  return (
    <nav className="folders" aria-label="Dossiers">
      <span className="side-label">Dossiers</span>
      <ul>{childrenOf(notebooks, undefined).map((folder) => branch(folder, 0))}</ul>
      <button type="button" className="folder-add" onClick={add}>
        <PlusIcon size={16} /> Nouveau dossier
      </button>
      <div className="folders-total">
        <span>Total restant par mois</span>
        <b className="num">{fmtSigned(grandTotal(notebooks))} €</b>
      </div>
      {opened && <NotebookSheet notebook={opened} onClose={() => setCreated(null)} />}
    </nav>
  )
}
