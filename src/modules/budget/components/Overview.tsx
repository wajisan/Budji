import type { ReactNode } from 'react'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { expenseShares, type Overview } from '../model/overview'
import { dailyDetail } from './billText'

/** Haut de l'aperçu : reste à vivre, revenus, dépenses et répartition par dossier. */
export function OverviewSummary({ data, automatic = 0, next }: { data: Overview; automatic?: number; next?: ReactNode }) {
  const shares = expenseShares(data.expenseGroups)
  const daily = data.incomeLines.filter((line) => line.bill.daily)
  return (
    <>
      <div className="col" style={{ gap: 6 }}>
        <span className="label">Reste à vivre</span>
        <b className="remaining num">{fmtSigned(data.remaining)} €</b>
      </div>

      <div className="figures">
        <div className="figure">
          <span className="label">Revenus</span>
          <b className="num">{fmtAmount(data.income)} €</b>
          {daily.length === 1 && <span className="small">{dailyDetail(daily[0].bill.daily!)}</span>}
        </div>
        <div className="figure">
          <span className="label">Dépenses</span>
          <b className="num">{fmtAmount(data.expense)} €</b>
          {automatic > 0 && <span className="small">dont {fmtAmount(automatic)} € prélevés</span>}
        </div>
        {next}
      </div>

      {shares.length > 0 && (
        <div className="col" style={{ gap: 10 }}>
          <span className="label">Où part l'argent</span>
          <div className="shares" aria-hidden="true">
            {shares.map((share, index) => (
              <span key={index} data-shade={index} style={{ flexGrow: share.total }} />
            ))}
          </div>
          <ul className="shares-legend">
            {shares.map((share, index) => (
              <li key={index}>
                <span data-shade={index} />
                {share.name} {share.percent} %
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
