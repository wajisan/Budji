/**
 * Fusion à trois voies d'un document découpé en éléments (un dossier, un crédit, un calendrier) :
 * `base` est la dernière version synchronisée, `local` celle de l'appareil, `remote` celle du serveur.
 */

export type ItemSpec = {
  /** Découpe un document en éléments identifiés, dans leur ordre. */
  split: (doc: unknown) => [string, unknown][]
  /** Recompose un document à partir d'éléments ordonnés. */
  join: (items: [string, unknown][]) => unknown
}

/** Document = tableau d'objets à `id` (dossiers, crédits). */
export const byId: ItemSpec = {
  split: (doc) =>
    Array.isArray(doc)
      ? doc.flatMap((item): [string, unknown][] =>
          typeof item === 'object' && item !== null && typeof (item as { id?: unknown }).id === 'string' ? [[(item as { id: string }).id, item]] : [],
        )
      : [],
  join: (items) => items.map(([, item]) => item),
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Règles, élément par élément :
 * - changé d'un seul côté (ajout, modification, suppression) : ce côté l'emporte ;
 * - changé des deux côtés : l'appareil l'emporte (c'est la dernière intention de l'utilisateur ici),
 *   sauf si l'un des deux l'a supprimé et l'autre modifié : on garde la version modifiée, rien ne se perd.
 * Ordre : celui de l'appareil, puis les éléments ajoutés sur le serveur, dans son ordre.
 */
export function merge3(spec: ItemSpec, base: unknown, local: unknown, remote: unknown): unknown {
  const B = new Map(spec.split(base))
  const L = new Map(spec.split(local))
  const R = new Map(spec.split(remote))
  const order = [...L.keys(), ...[...R.keys()].filter((id) => !L.has(id))]
  const out: [string, unknown][] = []
  for (const id of order) {
    const b = B.get(id)
    const l = L.get(id)
    const r = R.get(id)
    let pick: unknown
    if (same(l, r)) pick = l
    else if (same(l, b)) pick = r
    else if (same(r, b)) pick = l
    else if (l === undefined) pick = r
    else pick = l
    if (pick !== undefined) out.push([id, pick])
  }
  return spec.join(out)
}
