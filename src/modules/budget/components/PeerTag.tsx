import { Link } from 'react-router'
import { entityBackground } from '../model/colors'
import { notebooksStore } from '../model/storage'
import { peerOf } from '../model/transfers'
import { folderTrail } from '../model/tree'
import type { Bill } from '../model/types'
import { folderPath, useEntityId } from '../model/useEntity'

/** Étiquette d'un virement : l'entité d'en face, à sa couleur ; un clic ouvre le dossier qui porte l'autre moitié. */
export function PeerTag({ bill }: { bill: Bill }) {
  const entity = useEntityId()
  const all = notebooksStore.use()
  const peer = peerOf(all, bill.transfer, entity)
  const root = peer && all.find((n) => n.id === peer.root)
  if (!peer || !root) return null
  const out = bill.value < 0 || (bill.value === 0 && bill.kind !== 'income')
  return (
    <Link
      to={folderPath(peer.root, peer.folder)}
      className="tag peer-tag"
      style={{ background: entityBackground(root.color) }}
      title={`${out ? 'Virement vers' : 'Virement reçu de'} ${folderTrail(all, peer.folder)}`}
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      {out ? '→' : '←'} {root.name || 'Sans titre'}
    </Link>
  )
}
