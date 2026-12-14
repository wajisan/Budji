import { useEffect, useState } from 'react'
import { api } from '../../shared/auth/api'
import { DownloadIcon } from '../../shared/ui/Icons'
import './account.css'

type ApkInfo = { available: boolean; version?: string; build?: number; bytes?: number }

/** Version de la coque Android qui affiche la page, lue dans son agent utilisateur (`budji-android/1.0.0`). */
const installed = /budji-android\/([\w.]+)/.exec(navigator.userAgent)?.[1]

const size = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} Ko`

/** Application Android : une coque qui ouvre budji.wajitech.fr ; téléchargement de l'APK servi par `/api/apk`. */
export function ApkPanel() {
  const [info, setInfo] = useState<ApkInfo | null | undefined>(undefined)
  useEffect(() => {
    api<ApkInfo>('GET', '/api/apk/info').then(setInfo, () => setInfo(null))
  }, [])

  const outdated = installed && info?.version && installed !== info.version
  return (
    <section className="panel">
      <h2>Application Android</h2>
      {installed && <p className="small">Version installée : {installed}{info?.version && !outdated ? ' · à jour' : ''}</p>}
      {info === undefined && <p className="small">Recherche…</p>}
      {info === null && <p className="small">Serveur injoignable.</p>}
      {info && !info.available && <p className="small">Aucune version publiée.</p>}
      {info?.available && (!installed || outdated) && (
        <a className="link-btn apk-link" href="/api/apk" download="budji.apk">
          <DownloadIcon size={16} /> {outdated ? 'Mettre à jour' : 'Télécharger l’APK'} · v{info.version} · {size(info.bytes ?? 0)}
        </a>
      )}
      {!installed && <p className="small">À installer sur Android : autorisez l’installation depuis votre navigateur si on vous le demande. L’app ouvre budji.wajitech.fr : connectez-vous avec votre compte pour y retrouver vos données (en invité, elles restent propres à chaque appareil).</p>}
    </section>
  )
}
