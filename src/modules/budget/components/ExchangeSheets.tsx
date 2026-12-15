import { useState } from 'react'
import { saveFile } from '../../../shared/lib/saveFile'
import { Sheet } from '../../../shared/ui/Sheet'
import { craStore, type MonthView } from '../../cra'
import { loansStore } from '../../loans'
import { buildExport, mergeImport, type ImportedEntity } from '../model/exchange'
import { notebooksStore } from '../model/storage'
import { childrenOf } from '../model/tree'
import { useResolvedNotebooks } from '../model/useResolved'

/** Choix des entités à exporter, toutes cochées de base ; le fichier est chiffré pour le mois affiché. */
export function ExportSheet({ view, onClose }: { view: MonthView; onClose: () => void }) {
  const stored = notebooksStore.use()
  const resolved = useResolvedNotebooks(view)
  const roots = childrenOf(stored, undefined)
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set(roots.map((root) => root.id)))

  const [error, setError] = useState('')

  const toggle = (id: string) =>
    setPicked((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const download = () => {
    const ids = roots.filter((root) => picked.has(root.id)).map((root) => root.id)
    const file = buildExport(ids, { stored, resolved, loans: loansStore.get(), cra: craStore.get(), view })
    const problem = saveFile(`budji-${file.exporteLe.slice(0, 10)}.json`, 'application/json', JSON.stringify(file, null, 2))
    if (problem) setError(problem)
    else onClose()
  }

  return (
    <Sheet
      side
      title="Exporter"
      onClose={onClose}
      footer={<button type="button" className="btn-primary" disabled={picked.size === 0} onClick={download}>Télécharger le fichier</button>}
    >
      <p className="muted">Un fichier JSON lisible : à réimporter ici, ou à confier à un agent IA pour analyser les comptes.</p>
      <fieldset className="form-field picks">
        <legend className="label">Entités</legend>
        {roots.map((root) => (
          <label key={root.id} className="pick-row">
            <input type="checkbox" className="pick" checked={picked.has(root.id)} onChange={() => toggle(root.id)} />
            {root.name || 'Sans titre'}
          </label>
        ))}
      </fieldset>
      {error && <p className="notice" role="alert">{error}</p>}
    </Sheet>
  )
}

/** Entités lues dans un fichier : on choisit celles à importer ; une entité déjà présente est remplacée. */
export function ImportSheet({
  entities,
  onClose,
  title = 'Importer',
  intro,
  legend = 'Entités du fichier',
}: {
  entities: ImportedEntity[]
  onClose: () => void
  title?: string
  intro?: string
  legend?: string
}) {
  const stored = notebooksStore.use()
  const [picked, setPicked] = useState<ReadonlySet<number>>(() => new Set(entities.map((_, index) => index)))
  const toggle = (index: number) =>
    setPicked((current) => {
      const next = new Set(current)
      if (!next.delete(index)) next.add(index)
      return next
    })
  const apply = () => {
    const merged = mergeImport({ notebooks: notebooksStore.get(), loans: loansStore.get(), cra: craStore.get() }, entities.filter((_, index) => picked.has(index)))
    craStore.set(merged.cra)
    loansStore.set(merged.loans)
    notebooksStore.set(merged.notebooks)
    onClose()
  }

  return (
    <Sheet
      side
      title={title}
      onClose={onClose}
      footer={<button type="button" className="btn-primary" disabled={picked.size === 0} onClick={apply}>Importer</button>}
    >
      {intro && <p className="muted">{intro}</p>}
      <fieldset className="form-field picks">
        <legend className="label">{legend}</legend>
        {entities.map((entity, index) => {
          const root = entity.notebooks[0]
          const existing = stored.find((n) => n.id === root.id && n.parentId === undefined)
          return (
            <label key={root.id} className="pick-row">
              <input type="checkbox" className="pick" checked={picked.has(index)} onChange={() => toggle(index)} />
              <span className="stack">
                <span>{root.name || 'Sans titre'}</span>
                <span className="small">
                  {entity.notebooks.length - 1} sous-dossier{entity.notebooks.length > 2 ? 's' : ''}, {entity.loans.length} crédit{entity.loans.length > 1 ? 's' : ''}
                  {existing ? ` · remplace « ${existing.name || 'Sans titre'} »` : ' · nouvelle entité'}
                </span>
              </span>
            </label>
          )
        })}
      </fieldset>
      {entities.some((entity) => stored.some((n) => n.id === entity.notebooks[0].id && n.parentId === undefined)) && (
        <p className="notice">Une entité remplacée perd ses dossiers et lignes actuels au profit de ceux du fichier.</p>
      )}
    </Sheet>
  )
}
