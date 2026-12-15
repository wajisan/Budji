import { memo, useState } from 'react'
import { fmtCents } from '../../../shared/lib/format'
import { DownloadIcon } from '../../../shared/ui/Icons'
import { downloadScheduleCsv } from '../model/csv'
import { monthlyInsurance } from '../model/payment'
import type { Loan, ScheduleRow } from '../model/types'
import type { LoanReport } from '../model/useLoanReport'
import { fmtShortMonth } from '../model/yearMonth'

/** Les prochaines échéances ; tout l'échéancier à la demande, exportable en CSV. */
export function ScheduleSection({ loan, report }: { loan: Loan; report: LoanReport }) {
  const [all, setAll] = useState(false)
  const [error, setError] = useState('')
  const [showPast, setShowPast] = useState(false)
  const current = report.current?.mois ?? 1
  const from = all && showPast ? 1 : current
  const rows = report.rows.filter((row) => row.mois >= from && (all || row.mois < current + 3))
  const insurance = monthlyInsurance(loan)

  return (
    <section className="col" style={{ gap: 12 }}>
      <div className="schedule-actions">
        <h2>{all ? 'Échéancier' : 'Prochaines échéances'}</h2>
        <button type="button" className="text-btn" onClick={() => setAll((v) => !v)}>
          {all ? 'Réduire' : `Voir les ${report.rows.length}`}
        </button>
      </div>
      {all && (
        <div className="schedule-actions">
          {current > 1 && (
            <button type="button" className="text-btn" onClick={() => setShowPast((v) => !v)}>
              {showPast ? 'Masquer les mois passés' : 'Afficher les mois passés'}
            </button>
          )}
          <button type="button" className="link-btn" onClick={() => setError(downloadScheduleCsv(report.rows, loan.name) ?? '')}>
            <DownloadIcon size={18} /> CSV
          </button>
        </div>
      )}
      {all && error && <p className="notice" role="alert">{error}</p>}
      <ScheduleTable rows={rows} currentMois={report.current?.mois} earlyMois={report.early?.mois} />
      {insurance > 0 && <p className="small">Assurance de {fmtCents(insurance)} € par mois en plus de chaque échéance.</p>}
    </section>
  )
}

const ScheduleTable = memo(function ScheduleTable({ rows, currentMois, earlyMois }: { rows: ScheduleRow[]; currentMois?: number; earlyMois?: number }) {
  return (
    <div className="schedule">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Intérêts</th>
            <th>Capital</th>
            <th>Restant dû</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.mois} className={row.mois === currentMois ? 'current' : row.mois === earlyMois ? 'early' : undefined}>
              <td>{fmtShortMonth(row.date)}</td>
              <td>{fmtCents(row.interets)}</td>
              <td>{fmtCents(row.capital)}</td>
              <td>{fmtCents(row.restant)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
})
