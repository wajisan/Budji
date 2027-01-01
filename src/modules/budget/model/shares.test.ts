import { describe, expect, it } from 'vitest'
import { balance, fromDraft, isDraftEmpty, toDraft } from './bills'
import { buildExport, mergeImport, parseExport } from './exchange'
import { resolveMonth } from './resolve'
import { identify, shareSources } from './shares'
import { readNotebooks } from './storage'
import { linkTransfer } from './transfers'
import type { Bill, Notebook } from './types'

const part = (of: string, percent: number, more: Partial<Bill> = {}): Bill => ({ label: 'Part', value: 0, kind: 'expense', share: { of, percent }, ...more })
const folder = (bills: Bill[], id = 'invest'): Notebook => ({ id, name: id, countMe: true, bills })
const resolve = (all: Notebook[]) => resolveMonth(all, { month: 0, daysOf: () => 10, loanOf: () => ({ name: 'Prêt', payment: 800 }) })
const values = (all: Notebook[]) => resolve(all)[0].bills.map((bill) => bill.value)

describe('pourcentage d’une autre ligne', () => {
  it('suit le montant d’origine, en dépense ou en revenu', () => {
    expect(values([folder([part('eco', 60), { id: 'eco', label: 'Économie', value: 1000 }])])).toEqual([-600, 1000])
    expect(values([folder([part('eco', 60), { id: 'eco', label: 'Économie', value: 1500 }])])).toEqual([-900, 1500])
    expect(values([folder([part('eco', 12.5, { kind: 'income' }), { id: 'eco', label: 'Loyer', value: -800 }])])).toEqual([100, -800])
  })

  it('compte dans le total et nomme son origine', () => {
    const [shown] = resolve([folder([part('eco', 60), { id: 'eco', label: 'Économie', value: 1000 }])])
    expect(balance(shown.bills)).toBe(400)
    expect(shown.bills[0].part).toEqual({ percent: 60, source: 'Économie' })
  })

  it('part d’un TJM, d’un crédit ou d’un autre pourcentage', () => {
    expect(values([folder([part('tjm', 20), { id: 'tjm', label: '', value: 500, period: 'day' }])])[0]).toBe(-1000)
    expect(values([folder([part('pret', 50), { id: 'pret', label: '', value: 0, kind: 'expense', period: 'loan', loan: 'l' }])])[0]).toBe(-400)
    expect(values([folder([part('p', 50), part('eco', 50, { id: 'p' }), { id: 'eco', label: '', value: 1000 }])])).toEqual([-250, -500, 1000])
  })

  it('vaut 0 si l’origine a disparu ou en cas de boucle', () => {
    expect(resolve([folder([part('rien', 60)])])[0].bills[0]).toMatchObject({ value: 0, part: { percent: 60 } })
    expect(values([folder([part('b', 50, { id: 'a' }), part('a', 50, { id: 'b' })])])).toEqual([0, 0])
  })

  it('ne propose ni la ligne elle-même ni celles qui en dépendent', () => {
    const invest = folder([part('eco', 50, { id: 'a' }), part('a', 50), { id: 'eco', label: '', value: 10 }])
    expect(shareSources([invest], invest, 0)).toEqual([2])
    expect(shareSources([invest], invest)).toEqual([0, 1, 2])
  })

  it('identifie l’origine une seule fois', () => {
    const first = identify([folder([{ label: 'Économie', value: 1000 }])], 'invest', '#0')
    expect(first.all[0].bills[0].id).toBe(first.id)
    expect(identify(first.all, 'invest', '#0')).toEqual(first)
  })

  it('se garde à l’enregistrement, à la relecture et à l’export', () => {
    const eco: Bill = { id: 'eco', label: 'Économie', value: 1000 }
    const all = [folder([part('eco', 60), eco])]
    expect(all[0].bills.map((bill) => fromDraft(toDraft(bill)))).toEqual(all[0].bills)
    expect(readNotebooks(JSON.parse(JSON.stringify(all)))).toEqual(all)
    const cra = { presence: [], absences: [], seeded: [] }
    const file = JSON.parse(JSON.stringify(buildExport(['invest'], { stored: all, resolved: resolve(all), loans: [], cra, view: { year: 2027, month: 0 } })))
    expect(file.entites[0].lignes[0]).toMatchObject({ pourcentage: 60, pourcentageDe: 'eco', montantDuMois: -600 })
    expect(mergeImport({ notebooks: all, loans: [], cra }, parseExport(file)).notebooks).toEqual(all)
    // Identifiant déjà pris par une autre entité : renouvelé, la part suit.
    const other = folder([eco], 'autre')
    const copy = mergeImport({ notebooks: [other], loans: [], cra }, parseExport(file)).notebooks[1].bills
    expect(copy[1].id).not.toBe('eco')
    expect(copy[0].share!.of).toBe(copy[1].id)
  })

  it('reste juste des deux côtés d’un virement, et survit à la modification de l’autre moitié', () => {
    const perso: Notebook = { id: 'perso', name: 'Perso', countMe: true, bills: [{ label: 'Économie', value: -1000, transfer: 't' }] }
    const invest = folder([part('eco', 60), { id: 'eco', label: 'Économie', value: 1000, transfer: 't' }])
    const changed = linkTransfer([invest, { ...perso, bills: [{ ...perso.bills[0], value: -2000 }] }], 'perso', { ...perso.bills[0], value: -2000 }, 'invest')
    expect(values(changed)).toEqual([-1200, 2000])
    const sent = part('eco', 60, { transfer: 'u' })
    const linked = linkTransfer([folder([sent, invest.bills[1]]), { ...perso, bills: [] }], 'invest', sent, 'perso')
    expect(resolve(linked)[1].bills[0].value).toBe(600)
  })

  it('n’est pas prêt sans part ni origine', () => {
    const draft = { type: 'expense' as const, label: 'Part', amount: '', share: { percent: '', source: 'eco' } }
    expect(isDraftEmpty(draft)).toBe(true)
    expect(isDraftEmpty({ ...draft, share: { percent: '60', source: '' } })).toBe(true)
    expect(isDraftEmpty({ ...draft, share: { percent: '60', source: 'eco' } })).toBe(false)
  })
})
