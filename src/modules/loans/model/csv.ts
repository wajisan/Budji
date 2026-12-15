import { saveFile } from '../../../shared/lib/saveFile'
import type { ScheduleRow } from './types'
import { fmtShortMonth } from './yearMonth'

/** Échéancier au format CSV (séparateur `;`, BOM pour Excel). */
export function scheduleToCsv(rows: readonly ScheduleRow[]): string {
  const header = ['#', 'Date', 'Intérêts', 'Capital', 'Échéance', 'Restant dû']
  const lines = rows.map((r) => [r.mois, fmtShortMonth(r.date), r.interets.toFixed(2), r.capital.toFixed(2), r.total.toFixed(2), r.restant.toFixed(2)])
  return '﻿' + [header, ...lines].map((line) => line.join(';')).join('\n')
}

/** Message d'erreur, ou rien si le fichier est enregistré. */
export function downloadScheduleCsv(rows: readonly ScheduleRow[], loanName: string): string | undefined {
  return saveFile(`echeancier-${loanName.trim() || 'credit'}.csv`, 'text/csv', scheduleToCsv(rows))
}
