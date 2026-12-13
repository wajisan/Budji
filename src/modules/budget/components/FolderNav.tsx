import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { fmtSigned } from '../../../shared/lib/format'
import { ChevronDown, ChevronRight, PlusIcon } from '../../../shared/ui/Icons'
import { useMonth } from '../../cra'
import { addNotebook } from '../model/actions'
import { childrenOf, folderTotal } from '../model/tree'
import type { Notebook } from '../model/types'
import { folderPath, useEntityId, useEntityResolved, useEntityStored } from '../model/useEntity'
import { useDropTarget } from './drag'
import { NotebookSheet } from './NotebookSheet'
import '../budget.css'

/** Arborescence de l'entité ouverte dans la barre latérale ; un crédit y est un sous-dossier, qui mène à son détail. */
export function FolderNav() {
  const [view] = useMonth()
  const entity = useEntityId()
  const notebooks = useEntityResolved(view)
  const stored = useEntityStored()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set())
  const [created, setCreated] = useState<string | null>(null)
  const drop = useDropTarget()

  const home = `/e/${entity}`
  const current = pathname === home ? (params.get('dossier') ?? entity) : undefined
  const currentLoan = pathname.match(/\/credits\/([^/]+)$/)?.[1]
  const opened = stored.find((n) => n.id === created)
  const root = notebooks[0]

  const toggle = (id: string) =>
    setClosed((previous) => {
      const next = new Set(previous)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const add = () => {
    const parent = current ?? entity
    const { id } = addNotebook(parent)
    setCreated(id)
    navigate(folderPath(entity, parent))
  }

  const branch = (folder: Notebook, depth: number) => {
    const children = childrenOf(notebooks, folder.id)
    const loans = folder.bills.filter((bill) => bill.linked?.name)
    const open = !closed.has(folder.id)
    const name = folder.name || 'Sans titre'
    const nested = children.length + loans.length > 0
    return (
      <li key={folder.id}>
        <div className={folder.countMe ? 'folder' : 'folder excluded'} data-current={folder.id === current || undefined} style={{ paddingLeft: depth * 12 }} {...drop(folder.id)}>
          {nested ? (
            <button type="button" className="folder-toggle" aria-expanded={open} aria-label={`Contenu de ${name}`} onClick={() => toggle(folder.id)}>
              {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          ) : (
            <span className="folder-toggle" />
          )}
          <Link to={folderPath(entity, folder.id)} aria-current={folder.id === current ? 'true' : undefined}>
            <span className="folder-name">{name}</span>
            {folder.bills.some((bill) => bill.daily) && <span className="tag">TJM</span>}
            <span className="num">{fmtSigned(folderTotal(notebooks, folder))}</span>
          </Link>
        </div>
        {nested && open && (
          <ul>
            {children.map((child) => branch(child, depth + 1))}
            {loans.map((bill) => (
              <li key={bill.linked!.id}>
                <div className="folder" data-current={bill.linked!.id === currentLoan || undefined} style={{ paddingLeft: (depth + 1) * 12 }}>
                  <span className="folder-toggle" />
                  <Link to={`${home}/credits/${bill.linked!.id}`} state={{ back: folderPath(entity, folder.id) }}>
                    <span className="folder-name">{bill.linked!.name}</span>
                    <span className="tag">Crédit</span>
                    <span className="num">{fmtSigned(bill.value)}</span>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </li>
    )
  }

  return (
    <nav className="folders" aria-label="Dossiers">
      <span className="side-label">Dossiers</span>
      <ul>{root && branch(root, 0)}</ul>
      <button type="button" className="folder-add" onClick={add}>
        <PlusIcon size={16} /> Nouveau sous-dossier
      </button>
      <div className="folders-total">
        <span>Bénéfice</span>
        <b className="num">{root ? fmtSigned(folderTotal(notebooks, root)) : '—'} €</b>
      </div>
      {opened && <NotebookSheet notebook={opened} onClose={() => setCreated(null)} />}
    </nav>
  )
}
