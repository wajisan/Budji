import { useState, type ReactNode } from 'react'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { expenseShares, type Overview } from '../model/overview'

type Props = {
  data: Overview
  /** Mois affiché, « décembre 2026 » : celui du calendrier. */
  month: string
  automatic?: number
  next?: ReactNode
  /** Au bout de la ligne de la jauge « Charges » (bouton « Gérer »). */
  tools?: ReactNode
}

/** Haut de l'aperçu : bénéfice, revenus, dépenses et répartition des charges par tableau, en % ou en euros. */
export function OverviewSummary({ data, month, automatic = 0, next, tools }: Props) {
  const shares = expenseShares(data.tables)
  const [euros, setEuros] = useState(false)
  const [whole, cents] = fmtSigned(data.benefit).split(',')
  const gauge = shares.length > 1
  return (
    <>
      <div className="col" style={{ gap: 6 }}>
        <span className="label">Bénéfice · {month}</span>
        <b className="remaining num">{whole}{cents && <span className="cents">,{cents}</span>} €</b>
      </div>

      <div className="figures">
        <div className="figure">
          <span className="label">Revenus</span>
          <b className="num">{fmtAmount(data.income)} €</b>
        </div>
        <div className="figure">
          <span className="label">Dépenses</span>
          <b className="num">{fmtAmount(data.expense)} €</b>
          {automatic > 0 && <span className="small">dont {fmtAmount(automatic)} € prélevés</span>}
        </div>
        {next}
      </div>

      {gauge ? (
        <div className="col" style={{ gap: 10 }}>
          <div className="gauge-head">
            <span className="label">Charges</span>
            <button type="button" className="badge" aria-label={euros ? 'Afficher en pourcentages' : 'Afficher en euros'} onClick={() => setEuros(!euros)}>
              {euros ? '€' : '%'}
            </button>
            <span className="gauge-tools">{tools}</span>
          </div>
          <div className="shares" aria-hidden="true">
            {shares.map((share, index) => (
              <span key={index} data-shade={index} style={{ flexGrow: share.total }} />
            ))}
          </div>
          <ul className="shares-legend">
            {shares.map((share, index) => (
              <li key={index}>
                <span data-shade={index} />
                {share.name} <span className="num">{euros ? `${fmtAmount(share.total)} €` : share.percent === 0 ? '< 1 %' : `${share.percent} %`}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        tools && <div className="gauge-head"><span className="gauge-tools">{tools}</span></div>
      )}
    </>
  )
}
