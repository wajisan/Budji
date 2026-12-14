import { useMemo, useState } from 'react'
import { entitiesOf, ImportSheet, readNotebooks } from '../../modules/budget'
import { readCraDays } from '../../modules/cra'
import { readLoans } from '../../modules/loans'
import { useAuth } from '../../shared/auth/session'
import { guestRaw } from '../../shared/storage/space'
import { useSyncStatus } from '../../shared/sync/engine'

/** Marque propre à l'appareil (pas effacée à la déconnexion) : la proposition n'est faite qu'une fois par compte. */
const askedKey = (userId: string) => `budji:guest-import-asked:${userId}`

function asked(userId: string): boolean {
  try {
    return localStorage.getItem(askedKey(userId)) !== null
  } catch {
    return true
  }
}

/**
 * Première connexion d'un compte sur un appareil qui a des données invitées : on propose de les copier dans le
 * compte (une entité de même identifiant y est remplacée). Les données invitées restent sur l'appareil.
 * Attend la première synchro : avant, la copie du serveur écraserait l'import.
 */
export function GuestImport() {
  const auth = useAuth()
  const sync = useSyncStatus()
  const userId = auth.user?.id
  const [closed, setClosed] = useState(false)
  const entities = useMemo(() => {
    if (auth.status !== 'ok' || !userId || asked(userId)) return []
    const raw = guestRaw('tables')
    if (!Array.isArray(raw)) return []
    const notebooks = readNotebooks(raw)
    // Rien que l'exemple de départ : rien à importer.
    if (notebooks.every((n) => n.id.startsWith('budji-seed-'))) return []
    return entitiesOf({ notebooks, loans: readLoans(guestRaw('credits') ?? []), cra: readCraDays(guestRaw('cranr')) })
  }, [auth.status, userId])

  if (closed || !userId || entities.length === 0 || sync.lastSync === undefined) return null
  const close = () => {
    try {
      localStorage.setItem(askedKey(userId), String(Date.now()))
    } catch {
      // tant pis : la question reviendra
    }
    setClosed(true)
  }
  return (
    <ImportSheet
      entities={entities}
      onClose={close}
      title="Importer vos données"
      intro="Cet appareil a des données en mode invité. Les copier dans votre compte ? Elles restent aussi sur l’appareil, en invité."
      legend="Entités de l’appareil"
    />
  )
}
