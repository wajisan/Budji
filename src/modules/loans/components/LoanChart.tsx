import { useMemo, useState, type PointerEvent } from 'react'
import { fmtCeil, fmtCompact } from '../../../shared/lib/format'
import { remainingInterests } from '../model/summary'
import type { ScheduleRow } from '../model/types'
import type { LoanReport } from '../model/useLoanReport'
import { fmtMonthYear, isSameMonth } from '../model/yearMonth'
import { useElementWidth } from './useElementWidth'

const HEIGHT = 200
const PAD = { top: 8, right: 4, bottom: 22, left: 36 }

type Point = { row: ScheduleRow; capital: number; interests: number; savings?: number }

/** Capital et intérêts restants dans le temps ; épargne simulée en pointillé, jusqu'au remboursement anticipé. */
export function LoanChart({ report }: { report: LoanReport }) {
  const [showPast, setShowPast] = useState(false)
  const [ref, width] = useElementWidth<HTMLDivElement>()
  const [hover, setHover] = useState<number | null>(null)

  const points = useMemo(() => buildPoints(report, showPast), [report, showPast])
  const geometry = useMemo(() => layout(points, width), [points, width])
  const now = new Date()
  const todayIndex = points.findIndex((p) => isSameMonth(p.row.date, now))
  const focus = points[hover ?? Math.max(0, todayIndex)]
  const hasPast = report.rows.length > 0 && report.rows[0].date < new Date(now.getFullYear(), now.getMonth(), 1)

  if (points.length < 2 || !geometry) return null
  const { x, y, ticks, years } = geometry

  const onMove = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - box.left - PAD.left) / (width - PAD.left - PAD.right)
    setHover(Math.min(points.length - 1, Math.max(0, Math.round(ratio * (points.length - 1)))))
  }

  return (
    <section className="col" style={{ gap: 10 }}>
      <div className="chart-readout small" aria-live="polite">
        <b>{fmtMonthYear(focus.row.date)}</b>
        <span><i className="key capital" /> {fmtCeil(focus.capital)} €</span>
        <span><i className="key interests" /> {fmtCeil(focus.interests)} €</span>
        {focus.savings !== undefined && <span><i className="key savings" /> {fmtCeil(focus.savings)} €</span>}
      </div>
      <div ref={ref} className="chart">
        <svg width={width} height={HEIGHT} role="img" aria-label="Capital et intérêts restants" onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} className="chart-grid" />
              <text x={PAD.left - 6} y={y(t) + 4} textAnchor="end" className="chart-axis">{fmtCompact(t)}</text>
            </g>
          ))}
          {years.map((i) => (
            <text key={i} x={x(i)} y={HEIGHT - 6} textAnchor={edgeAnchor(x(i), width)} className="chart-axis">{points[i].row.date.getFullYear()}</text>
          ))}
          <path d={area(points, x, y, (p) => p.interests)} className="chart-interests" />
          <path d={area(points, x, y, (p) => p.capital)} className="chart-capital" />
          <path d={line(points, x, y, (p) => p.capital)} className="chart-capital-line" />
          <path d={line(points, x, y, (p) => p.savings)} className="chart-savings" />
          {report.early && <EarlyMark points={points} x={x} y={y} mois={report.early.mois} />}
          {focus && <line x1={x(points.indexOf(focus))} x2={x(points.indexOf(focus))} y1={PAD.top} y2={HEIGHT - PAD.bottom} className="chart-cursor" />}
        </svg>
      </div>
      {hasPast && (
        <button type="button" className="text-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setShowPast((v) => !v)}>
          {showPast ? 'Masquer les mois passés' : 'Afficher les mois passés'}
        </button>
      )}
    </section>
  )
}

function EarlyMark({ points, x, y, mois }: { points: Point[]; x: (i: number) => number; y: (v: number) => number; mois: number }) {
  const index = points.findIndex((p) => p.row.mois === mois)
  if (index < 0) return null
  return <circle cx={x(index)} cy={y(points[index].capital)} r={5} className="chart-early" />
}

function buildPoints(report: LoanReport, showPast: boolean): Point[] {
  const interests = remainingInterests(report.rows)
  const now = new Date()
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
  return report.rows
    .filter((row) => showPast || row.date >= monthStart)
    .map((row) => ({ row, capital: row.restant, interests: interests[row.mois - 1], savings: report.projection?.savings.get(row.mois) }))
}

function layout(points: Point[], width: number) {
  if (points.length < 2) return null
  const max = Math.max(...points.map((p) => Math.max(p.capital, p.interests, p.savings ?? 0)), 1)
  const top = niceCeil(max)
  const plotW = width - PAD.left - PAD.right
  const plotH = HEIGHT - PAD.top - PAD.bottom
  const x = (i: number) => PAD.left + (i / (points.length - 1)) * plotW
  const y = (v: number) => PAD.top + plotH - (v / top) * plotH
  const ticks = [0, top / 2, top]
  const januaries = points.flatMap((p, i) => (p.row.date.getMonth() === 0 ? [i] : []))
  const step = Math.max(1, Math.ceil(januaries.length / Math.max(1, Math.floor(plotW / 56))))
  return { x, y, ticks, years: januaries.filter((_, i) => i % step === 0) }
}

/** Les années collées au bord droit s'alignent à droite pour ne pas être coupées. */
function edgeAnchor(position: number, width: number): 'middle' | 'end' {
  return position > width - PAD.right - 16 ? 'end' : 'middle'
}

/** Arrondi supérieur « lisible » (1, 2, 5 × 10ⁿ). */
function niceCeil(value: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(value))
  const n = value / magnitude
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * magnitude
}

function line(points: Point[], x: (i: number) => number, y: (v: number) => number, value: (p: Point) => number | undefined): string {
  let d = ''
  points.forEach((p, i) => {
    const v = value(p)
    if (v === undefined) return
    d += `${d ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`
  })
  return d
}

function area(points: Point[], x: (i: number) => number, y: (v: number) => number, value: (p: Point) => number): string {
  const top = line(points, x, y, value)
  return `${top}L${x(points.length - 1).toFixed(1)},${y(0).toFixed(1)}L${x(0).toFixed(1)},${y(0).toFixed(1)}Z`
}
