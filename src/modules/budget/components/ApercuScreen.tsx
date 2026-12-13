import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { useDesktop } from '../../../shared/lib/useMediaQuery'
import { Screen } from '../../../shared/ui/Screen'
import { useMonth, type MonthView } from '../../cra'
import { addNotebook } from '../model/actions'
import { automaticTotal, daysInMonth, debitSchedule, nextDebit, type Debit } from '../model/debits'
import { overview, type OverviewLine } from '../model/overview'
import { notebooksStore } from '../model/storage'
import type { LedgerSide } from '../model/types'
import { useResolvedNotebooks } from '../model/useResolved'
import { AddMenu } from './AddMenu'
import { billName, dailyDetail } from './billText'
import type { Editing } from './editing'
import { LedgerSheet } from './LedgerSheet'
import { MonthPicker } from './MonthPicker'
import { OverviewSummary } from './Overview'
import '../budget.css'

/** Accueil en vue large. Sur mobile, l'aperçu est en haut de l'écran Budgets. */
export function ApercuScreen() {
  const desktop = useDesktop()
  const [view, setView] = useMonth()
  const stored = notebooksStore.use()
  const shown = useResolvedNotebooks(view)
  const [editing, setEditing] = useState<Editing>(null)
  if (!desktop) return <Navigate to="/budget" replace />

  const data = overview(shown)
  const debits = debitSchedule(data, daysInMonth(view))
  const open = editing?.side ? stored.find((n) => n.id === editing.id) : undefined
  const add = (side: LedgerSide, id: string | undefined) => setEditing({ id: id ?? addNotebook().id, side })
  const edit = (line: OverviewLine, side: LedgerSide) => setEditing({ id: line.folder.id, side })

  return (
    <Screen
      title="Aperçu du mois"
      actions={
        <>
          <MonthPicker view={view} onChange={setView} />
          <AddMenu notebooks={stored} onAdd={add} />
        </>
      }
    >
      <div className="apercu">
        <OverviewSummary data={data} automatic={automaticTotal(debits)} next={<NextDebit debit={nextDebit(debits, view)} view={view} />} />

        <section className="col" style={{ gap: 12 }}>
          <div className="section-total">
            <h2>Revenus</h2>
            <b className="num">+{fmtAmount(data.income)} €</b>
          </div>
          {data.incomeLines.length === 0 ? (
            <p className="muted">Aucun revenu.</p>
          ) : (
            <Table
              columns={['Nom', 'Dossier', 'Calcul']}
              rows={data.incomeLines.map((line) => ({
                line,
                cells: [line.folder.name || 'Sans titre', incomeHow(line)],
                amount: `+${fmtAmount(line.amount)} €`,
              }))}
              onEdit={(line) => edit(line, 'income')}
            />
          )}
        </section>

        <section className="col" style={{ gap: 16 }}>
          <div className="section-total">
            <h2>Dépenses</h2>
            <b className="num">{fmtSigned(-data.expense)} €</b>
          </div>
          {data.expenseGroups.length === 0 && <p className="muted">Aucune dépense.</p>}
          {data.expenseGroups.map((group) => (
            <div key={group.folder.id} className="col" style={{ gap: 8 }}>
              <div className="section-total small">
                <h3>{group.folder.name || 'Sans titre'}</h3>
                <span className="num">{fmtSigned(-group.total)} €</span>
              </div>
              <Table
                columns={['Nom', 'Catégorie', 'Récurrence', 'Prélevé le']}
                rows={group.lines.map((line) => ({
                  line,
                  cells: [line.bill.category ?? '—', expenseHow(line), line.bill.day ? `${line.bill.day} du mois` : '—'],
                  amount: `${fmtSigned(-line.amount)} €`,
                }))}
                onEdit={(line) => edit(line, 'expense')}
              />
            </div>
          ))}
        </section>

        {data.excluded.length > 0 && (
          <p className="small">Exclus du total : {data.excluded.map((folder) => folder.name || 'Sans titre').join(', ')}.</p>
        )}
      </div>

      {open && editing?.side && <LedgerSheet notebook={open} side={editing.side} onClose={() => setEditing(null)} />}
    </Screen>
  )
}

const incomeHow = ({ bill }: OverviewLine) =>
  bill.daily ? dailyDetail(bill.daily) : bill.period === 'year' ? `${fmtAmount(Math.abs(bill.value))} € par an` : 'Fixe'

const expenseHow = ({ bill, amount }: OverviewLine) => {
  if (bill.linked) return !bill.linked.name ? 'Crédit supprimé' : amount === 0 ? 'Rien ce mois-ci' : 'Mensualité de crédit'
  if (bill.scheduled) return `${fmtAmount(bill.scheduled.amount)} € par ${bill.scheduled.period === 'year' ? 'an' : 'trimestre'}`
  if (bill.period === 'quarter') return `${fmtAmount(Math.abs(bill.value))} € par trimestre`
  return bill.period === 'year' ? `${fmtAmount(Math.abs(bill.value))} € par an` : 'Mensuel'
}

function NextDebit({ debit, view }: { debit: Debit | undefined; view: MonthView }) {
  return (
    <Link to="/prelevements" className="figure">
      <span className="label">Prochain prélèvement</span>
      <b>{debit ? `Le ${debit.day} ${SHORT_MONTH.format(new Date(view.year, view.month, 1))}` : '—'}</b>
      <span className="small">{debit ? `${billName(debit.line.bill)} · ${fmtAmount(-debit.amount)} €` : 'Aucun prélèvement daté à venir'}</span>
    </Link>
  )
}

const SHORT_MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'short' })

type Row = { line: OverviewLine; cells: string[]; amount: string }

function Table({ columns, rows, onEdit }: { columns: string[]; rows: Row[]; onEdit: (line: OverviewLine) => void }) {
  return (
    <table className="lines">
      <thead>
        <tr>
          {columns.map((column) => <th key={column} scope="col">{column}</th>)}
          <th scope="col">Montant</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ line, cells, amount }, index) => (
          <tr key={index} onClick={() => onEdit(line)}>
            <th scope="row">
              <button type="button">{billName(line.bill)}</button>
            </th>
            {cells.map((cell, i) => <td key={i}>{cell}</td>)}
            <td className="num">{amount}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
