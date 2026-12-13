import type { Notebook } from '../model/types'

/** Options d'un choix de dossier, indentées selon l'arborescence. */
export function FolderOptions({ rows }: { rows: readonly { notebook: Notebook; depth: number }[] }) {
  return rows.map(({ notebook, depth }) => (
    <option key={notebook.id} value={notebook.id}>
      {'  '.repeat(depth) + (notebook.name || 'Sans titre')}
    </option>
  ))
}
