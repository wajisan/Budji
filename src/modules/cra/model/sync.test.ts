import { describe, expect, it } from 'vitest'
import { merge3 } from '../../../shared/sync/merge'
import { craSyncSpec } from './sync'

const empty = { presence: [], absences: [], seeded: [] }

describe('craSyncSpec', () => {
  it('fusionne deux calendriers modifiés chacun sur un appareil', () => {
    const base = { ...empty, others: { x: empty } }
    const local = { ...empty, presence: ['2026-12-01'], others: { x: empty } }
    const remote = { ...empty, others: { x: { ...empty, absences: ['2026-12-02'] } } }
    expect(merge3(craSyncSpec, base, local, remote)).toEqual({
      ...empty,
      presence: ['2026-12-01'],
      others: { x: { ...empty, absences: ['2026-12-02'] } },
    })
  })

  it('sans autres calendriers : pas de clé others', () => {
    expect(craSyncSpec.join(craSyncSpec.split(empty))).toEqual(empty)
  })
})
