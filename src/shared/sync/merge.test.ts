import { describe, expect, it } from 'vitest'
import { byId, merge3 } from './merge'

const a = { id: 'a', v: 1 }
const b = { id: 'b', v: 1 }
const c = { id: 'c', v: 1 }

describe('merge3', () => {
  it('garde les changements de chaque côté sur des éléments différents', () => {
    const local = [{ ...a, v: 2 }, b]
    const remote = [a, { ...b, v: 3 }]
    expect(merge3(byId, [a, b], local, remote)).toEqual([{ id: 'a', v: 2 }, { id: 'b', v: 3 }])
  })

  it('ajouts des deux côtés : ordre local puis ajouts du serveur', () => {
    const d = { id: 'd', v: 1 }
    expect(merge3(byId, [a], [c, a], [a, d])).toEqual([c, a, d])
  })

  it('suppression d’un côté, rien de l’autre : supprimé', () => {
    expect(merge3(byId, [a, b], [a], [a, b])).toEqual([a])
    expect(merge3(byId, [a, b], [a, b], [b])).toEqual([b])
  })

  it('modifié des deux côtés : l’appareil l’emporte', () => {
    expect(merge3(byId, [a], [{ ...a, v: 2 }], [{ ...a, v: 3 }])).toEqual([{ id: 'a', v: 2 }])
  })

  it('supprimé d’un côté et modifié de l’autre : la version modifiée est gardée', () => {
    expect(merge3(byId, [a], [], [{ ...a, v: 3 }])).toEqual([{ id: 'a', v: 3 }])
    expect(merge3(byId, [a], [{ ...a, v: 2 }], [])).toEqual([{ id: 'a', v: 2 }])
  })

  it('sans base (premier envoi) : union des deux', () => {
    expect(merge3(byId, null, [a], [b])).toEqual([a, b])
  })

  it('ordre changé sur l’appareil : gardé', () => {
    expect(merge3(byId, [a, b], [b, a], [a, b])).toEqual([b, a])
  })
})
