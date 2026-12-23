import { useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { fmtSigned } from '../../../shared/lib/format'
import { DownloadIcon, PencilIcon, PlusIcon } from '../../../shared/ui/Icons'
import { Logo } from '../../../shared/ui/Logo'
import { Screen } from '../../../shared/ui/Screen'
import { useDesktop } from '../../../shared/lib/useMediaQuery'
import { useMonth } from '../../cra'
import { addNotebook } from '../model/actions'
import { entityBackground } from '../model/colors'
import { parseExport, type ImportedEntity } from '../model/exchange'
import { notebooksStore } from '../model/storage'
import { childrenOf, folderTotal } from '../model/tree'
import { useResolvedNotebooks } from '../model/useResolved'
import { ExportSheet, ImportSheet } from './ExchangeSheets'
import { NotebookSheet } from './NotebookSheet'
import '../budget.css'

/** Accueil : choisir l'entité (dossier racine) à gérer, à la façon d'un profil ; exporter ou importer des entités. */
export function EntityPicker({ actions }: { actions?: ReactNode } = {}) {
  // Le mois est celui du calendrier des jours travaillés : il chiffre les TJM et les crédits.
  const [view] = useMonth()
  // En large, la barre latérale porte déjà le logo.
  const desktop = useDesktop()
  const stored = notebooksStore.use()
  const shown = useResolvedNotebooks(view)
  const [editing, setEditing] = useState<{ id: string; creating?: boolean } | null>(null)
  const [exporting, setExporting] = useState(false)
  const [imported, setImported] = useState<ImportedEntity[] | null>(null)
  const [error, setError] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const roots = childrenOf(stored, undefined)
  const open = stored.find((n) => n.id === editing?.id)
  // Le total part de la racine chiffrée : la racine enregistrée compterait ses lignes au TJM pour 0.
  const totalOf = (id: string) => {
    const root = shown.find((n) => n.id === id)
    return root ? folderTotal(shown, root) : 0
  }

  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0]
    event.target.value = ''
    if (!picked) return
    try {
      setImported(parseExport(JSON.parse(await picked.text())))
      setError('')
    } catch (cause) {
      setError(cause instanceof SyntaxError ? 'Ce fichier n’est pas un JSON valide.' : cause instanceof Error ? cause.message : 'Import impossible.')
    }
  }

  return (
    <Screen title="Entités" lead={desktop ? undefined : <Logo />} actions={actions}>
      <div className="entities">
        {roots.map((root) => (
          <div key={root.id} className="entity-wrap">
            <Link to={`/e/${root.id}`} className="entity">
              <span className="entity-avatar" aria-hidden="true" style={{ background: entityBackground(root.color) }}>
                {(root.name.trim()[0] ?? '?').toUpperCase()}
              </span>
              <span className="entity-name">{root.name || 'Sans titre'}</span>
              <span className="entity-total num">{fmtSigned(totalOf(root.id))} € / mois</span>
            </Link>
            <button type="button" className="entity-edit" aria-label={`Modifier ${root.name || 'l’entité'}`} onClick={() => setEditing({ id: root.id })}>
              <PencilIcon size={14} />
            </button>
          </div>
        ))}
        <button type="button" className="entity entity-new" onClick={() => setEditing({ id: addNotebook().id, creating: true })}>
          <span className="entity-avatar" aria-hidden="true"><PlusIcon size={28} /></span>
          <span className="entity-name">Nouvelle entité</span>
        </button>
      </div>

      <div className="exchange">
        <button type="button" className="link-btn" onClick={() => setExporting(true)} disabled={roots.length === 0}>
          <DownloadIcon size={16} /> Exporter
        </button>
        <button type="button" className="link-btn" onClick={() => file.current?.click()}>
          <span className="flip"><DownloadIcon size={16} /></span> Importer
        </button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={readFile} />
      </div>
      {error && <p className="notice" role="alert">{error}</p>}

      {open && <NotebookSheet notebook={open} creating={editing?.creating} onClose={() => setEditing(null)} />}
      {exporting && <ExportSheet view={view} onClose={() => setExporting(false)} />}
      {imported && <ImportSheet entities={imported} onClose={() => setImported(null)} />}
    </Screen>
  )
}
