import { memo, useState } from 'react'
import { fmtCents } from '../../../shared/lib/format'
import { Collapse } from '../../../shared/ui/Collapse'
import { DownloadIcon } from '../../../shared/ui/Icons'
import { downloadScheduleCsv } from '../model/csv'
import type { ScheduleRow } from '../model/types'
import type { LoanReport } from '../model/useLoanReport'
import { fmtShortMonth } from '../model/yearMonth'

/** Échéancier complet, mois passés masqués par défaut, exportable en CSV. */
export function ScheduleSection({ loanName, report }: { loanName: string; report: LoanReport }) {
  const [showPast, setShowPast] = useState(false)
  const from = showPast ? 1 : (report.current?.mois ?? 1)
  const rows = report.rows.filter((row) => row.mois >= from)

  return (
    <Collapse title="Échéancier">
      <div className="schedule-actions">
        {(report.current?.mois ?? 1) > 1 && (
          <button type="button" className="text-btn" onClick={() => setShowPast((v) => !v)}>
            {showPast ? 'Masquer les mois passés' : 'Afficher les mois passés'}
          </button>
        )}
        <button type="button" className="link-btn" onClick={() => downloadScheduleCsv(report.rows, loanName)}>
          <DownloadIcon size={18} /> CSV
        </button>
      </div>
      <ScheduleTable rows={rows} currentMois={report.current?.mois} earlyMois={report.early?.mois} />
    </Collapse>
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
