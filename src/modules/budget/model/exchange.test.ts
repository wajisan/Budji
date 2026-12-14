import { describe, expect, it } from 'vitest'
import type { CraState } from '../../cra'
import type { Loan } from '../../loans'
import { buildExport, entitiesOf, mergeImport, parseExport } from './exchange'
import { resolveMonth } from './resolve'
import type { Notebook } from './types'

const view = { year: 2026, month: 11 }
const stored: Notebook[] = [
  { id: 'pro', name: 'Pro', countMe: true, color: 'bleu', bills: [{ label: 'Mission', value: 500, period: 'day', calendar: 'main', day: 5 }, { label: 'Compta', value: -90 }, { label: 'Paie', value: -1500, transfer: 't1' }] },
  { id: 'voiture', name: 'Voiture', countMe: false, parentId: 'pro', bills: [{ label: '', value: 0, kind: 'expense', period: 'loan', loan: 'c1' }] },
  { id: 'perso', name: 'Perso', countMe: true, bills: [{ label: 'Loyer', value: -800 }, { label: 'Paie', value: 1500, transfer: 't1' }] },
]
const loans: Loan[] = [{ id: 'c1', name: 'Auto', createdAt: '', credit: '12000', taux: '3', mois: '48', firstDate: '2026-01', mensualiteInput: '', entity: 'pro' }]
const cra: CraState = { presence: ['2026-12-01', '2026-12-02'], absences: [], seeded: ['2026-12'] }
const resolved = resolveMonth(stored, { month: 11, daysOf: () => 2, loanOf: () => ({ name: 'Auto', payment: 265.61 }) })

describe('export', () => {
  const file = buildExport(['pro'], { stored, resolved, loans, cra, view }, new Date('2026-12-14T10:00:00Z'))
  const [entity] = file.entites

  it('écrit un arbre lisible, chiffré pour le mois', () => {
    expect(file.moisDeReference).toBe('2026-12')
    expect(entity.nom).toBe('Pro')
    expect(entity.lignes[0]).toMatchObject({ type: 'tjm', montant: 500, montantDuMois: 1000, joursTravailles: 2, jour: 5 })
    expect(entity.lignes[1]).toMatchObject({ type: 'depense', montant: -90 })
    expect(entity.lignes[2]).toMatchObject({ type: 'depense', virement: 't1', entiteLiee: 'Perso' })
    expect(entity.sousDossiers[0]).toMatchObject({ nom: 'Voiture', compte: false, lignes: [{ type: 'credit', credit: 'c1', montantDuMois: -265.61 }] })
    expect(entity.credits.map((loan) => loan.id)).toEqual(['c1'])
    expect(entity.calendriers.main.presence).toHaveLength(2)
  })

  it('se relit sans rien perdre', () => {
    const [read] = parseExport(JSON.parse(JSON.stringify(file)))
    expect(read.notebooks).toEqual(stored.filter((n) => n.id !== 'perso'))
    expect(read.loans[0]).toMatchObject({ id: 'c1', credit: '12000' })
  })

  it('remplace une entité présente et garde les autres', () => {
    const changed = stored.map((n) => (n.id === 'pro' ? { ...n, name: 'Ancien' } : n))
    const merged = mergeImport({ notebooks: changed, loans: [], cra: { presence: [], absences: [], seeded: [] } }, parseExport(file))
    expect(merged.notebooks.map((n) => n.name).sort()).toEqual(['Perso', 'Pro', 'Voiture'])
    expect(merged.loans).toHaveLength(1)
    expect(merged.cra.presence).toHaveLength(2)
  })

  it('donne un nouveau calendrier si le principal est déjà pris', () => {
    const others: Notebook[] = [{ id: 'autre', name: 'Autre', countMe: true, bills: [{ label: '', value: 300, period: 'day', calendar: 'main' }] }]
    const merged = mergeImport({ notebooks: others, loans: [], cra: { presence: [], absences: [], seeded: [] } }, parseExport(file))
    const line = merged.notebooks.find((n) => n.id === 'pro')!.bills[0]
    expect(line.calendar).not.toBe('main')
    expect(merged.cra.others?.[line.calendar!].presence).toHaveLength(2)
    expect(merged.cra.presence).toHaveLength(0)
  })

  it('refuse un fichier qui n’est pas un export', () => {
    expect(() => parseExport({ hello: 1 })).toThrow()
  })
})

describe('entitiesOf (invité → compte)', () => {
  it('découpe des stores entiers en entités, avec crédits et calendriers', () => {
    const entities = entitiesOf({ notebooks: stored, loans, cra })
    expect(entities.map((e) => e.notebooks.map((n) => n.id))).toEqual([['pro', 'voiture'], ['perso']])
    expect(entities[0].loans.map((l) => l.id)).toEqual(['c1'])
    expect(Object.keys(entities[0].calendars)).toEqual(['main'])
    expect(entities[1].loans).toEqual([])
  })

  it('importées dans un compte vide, on retrouve tout', () => {
    const merged = mergeImport({ notebooks: [], loans: [], cra: { presence: [], absences: [], seeded: [] } }, entitiesOf({ notebooks: stored, loans, cra }))
    expect(merged.notebooks.map((n) => n.id).sort()).toEqual(['perso', 'pro', 'voiture'])
    expect(merged.loans.map((l) => l.id)).toEqual(['c1'])
    expect(merged.cra.presence).toEqual(cra.presence)
  })
})
