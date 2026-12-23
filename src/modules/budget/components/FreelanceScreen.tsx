import { useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { FolderOptions } from './FolderOptions'
import { fmtCents, fmtSigned } from '../../../shared/lib/format'
import { useDesktop } from '../../../shared/lib/useMediaQuery'
import { useConfirm } from '../../../shared/ui/ConfirmDialog'
import { Screen } from '../../../shared/ui/Screen'
import { CraCalendar, MAIN_CALENDAR, monthLabel, useMonth, type MonthView } from '../../cra'
import { addBill, addNotebook, removeLine, setDailyRate } from '../model/actions'
import { toBill } from '../model/bills'
import { assignCalendars } from '../model/freelance'
import { notebooksStore } from '../model/storage'
import { flatten, folderTrail } from '../model/tree'
import type { Bill, Notebook } from '../model/types'
import { useEntityId, useEntityResolved, useEntityStored } from '../model/useEntity'
import { billName } from './billText'
import '../budget.css'

/**
 * Jours travaillés : les jours travaillés à gauche ; à droite, toutes les lignes au TJM de l'entité avec leur chemin,
 * et le TJM de celle choisie (`?ligne=` : son calendrier), prêt à changer ou à supprimer.
 * Ouvert depuis une ligne de l'aperçu (`state.back`), la flèche y ramène.
 */
export function FreelanceScreen() {
  const desktop = useDesktop()
  const [view, setView] = useMonth()
  const notebooks = useEntityResolved(view)
  const [params, setParams] = useSearchParams()
  const { state } = useLocation()
  const back = (state as { back?: string } | null)?.back
  const lines = flatten(notebooks).flatMap(({ notebook }) =>
    notebook.bills.flatMap((bill, index) => (bill.daily ? [{ folder: notebook, bill, daily: bill.daily, index }] : [])),
  )
  const line = lines.find((l) => l.daily.calendar === params.get('ligne')) ?? lines[0]
  const calendar = line?.daily.calendar ?? MAIN_CALENDAR
  // L'adresse de retour suit les changements de ligne.
  const choose = (id: string) => setParams({ ligne: id }, { replace: true, state })
  const removed = () => setParams({}, { replace: true, state })

  return (
    <Screen title="Jours travaillés" back={back}>
      <div className="freelance">
        <div className="freelance-body">
          <div className="folder-calendar">
            <CraCalendar key={calendar} calendarId={calendar} view={view} onViewChange={setView} />
          </div>
          <div className="col" style={{ gap: 20, minWidth: 0 }}>
            {/* Sur mobile, une seule ligne : le panneau dessous dit déjà tout. */}
            {lines.length > (desktop ? 0 : 1) && (
              <div className="tjm-lines" role="list" aria-label="Lignes au TJM">
                {lines.map((l) => (
                  <button
                    key={l.daily.calendar}
                    type="button"
                    role="listitem"
                    className="tjm-line"
                    aria-current={l === line || undefined}
                    onClick={() => choose(l.daily.calendar)}
                  >
                    <span className="stack">
                      <span className="t">{billName(l.bill)}</span>
                      <span className="small">{folderTrail(notebooks, l.folder.id)}</span>
                    </span>
                    <span className="v num">{fmtSigned(l.bill.value)} €</span>
                  </button>
                ))}
              </div>
            )}
            {line ? (
              <Income key={`${line.folder.id}-${line.index}`} folder={line.folder} index={line.index} bill={line.bill} daily={line.daily} view={view} onRemoved={removed} />
            ) : (
              <NewIncome />
            )}
          </div>
        </div>
      </div>
    </Screen>
  )
}

type IncomeProps = { folder: Notebook; index: number; bill: Bill; daily: NonNullable<Bill['daily']>; view: MonthView; onRemoved: () => void }

/** Détail du calcul ; le TJM s'enregistre à la saisie. */
function Income({ folder, index, bill, daily, view, onRemoved }: IncomeProps) {
  const [rate, setRate] = useState(daily.tjm ? String(daily.tjm) : '')
  const confirm = useConfirm()
  const remove = async () => {
    const ok = await confirm({ title: 'Supprimer cette ligne ?', message: `« ${billName(bill)} » sera retirée du dossier ${folder.name || 'Sans titre'}.`, confirmLabel: 'Supprimer', danger: true })
    if (!ok) return
    removeLine({ folder: folder.id, index })
    onRemoved()
  }
  const save = (next: string) => {
    setRate(next)
    setDailyRate(folder.id, index, next)
  }

  return (
    <section className="panel" aria-label="Calcul du revenu">
      <h2>{billName(bill)}</h2>
      <label className="form-field">
        <span className="label">TJM (€)</span>
        <input className="text-in" inputMode="decimal" placeholder="0" value={rate} onChange={(e) => save(e.target.value)} />
      </label>
      <dl className="sums">
        <div><dt>Jours travaillés</dt><dd>{daily.days} j</dd></div>
      </dl>
      <div className="col" style={{ gap: 4 }}>
        <span className="label">Revenu du mois</span>
        <b className="remaining num">{fmtCents(bill.value)} €</b>
      </div>
      <p className="notice">
        Compté dans le budget de <b>{monthLabel(view).toLowerCase()}</b>, dossier {folder.name || 'Sans titre'}.
      </p>
      <button type="button" className="link-btn danger" style={{ alignSelf: 'flex-start' }} onClick={remove}>Supprimer la ligne</button>
    </section>
  )
}

/** Aucune ligne au TJM : la créer d'ici, dans l'entité ouverte. */
function NewIncome() {
  const entity = useEntityId()
  const rows = flatten(useEntityStored())
  const [picked, setPicked] = useState('')
  const [rate, setRate] = useState('')
  const folder = rows.find((row) => row.notebook.id === picked)?.notebook ?? rows[0]?.notebook
  const bill = toBill('income', '', rate, { period: 'day' })

  return (
    <form
      className="panel"
      onSubmit={(event) => {
        event.preventDefault()
        if (bill.value <= 0) return
        if (!folder) {
          addBill(addNotebook(entity).id, bill)
          return
        }
        // Le calendrier de l'onglet CRA ne va qu'à une ligne de tout le budget : on le donne ici.
        const [placed] = assignCalendars(notebooksStore.get(), folder.id, [bill, ...folder.bills])
        addBill(folder.id, placed)
      }}
    >
      <h2>Revenu freelance</h2>
      <p className="muted">Indiquez votre TJM : le revenu du mois suit les jours travaillés du calendrier.</p>
      <label className="form-field">
        <span className="label">TJM (€)</span>
        <input className="text-in" inputMode="decimal" placeholder="0" value={rate} onChange={(e) => setRate(e.target.value)} />
      </label>
      {rows.length > 0 && (
        <label className="form-field">
          <span className="label">Dossier</span>
          <select className="text-in" value={folder?.id} onChange={(e) => setPicked(e.target.value)}>
            <FolderOptions rows={rows} />
          </select>
        </label>
      )}
      <button type="submit" className="btn-primary" disabled={bill.value <= 0}>Ajouter au budget</button>
    </form>
  )
}
