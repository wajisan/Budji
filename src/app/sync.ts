import { craStore, craSyncSpec } from '../modules/cra'
import { loansStore } from '../modules/loans'
import { notebooksStore } from '../modules/budget'
import { byId } from '../shared/sync/merge'
import { startSync } from '../shared/sync/engine'

/** Stores synchronisés d'un compte : le nom est la clé localStorage d'origine, et le document côté serveur. */
export function startAppSync(): void {
  startSync([
    { name: 'tables', store: notebooksStore, spec: byId },
    { name: 'credits', store: loansStore, spec: byId },
    { name: 'cranr', store: craStore, spec: craSyncSpec },
  ])
}
