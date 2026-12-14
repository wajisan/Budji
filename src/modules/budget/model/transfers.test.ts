import { describe, expect, it } from 'vitest'
import { removeFolders } from './tree'
import { dropOrphanTransfers, linkTransfer, peerOf, withPeers } from './transfers'
import type { Notebook } from './types'

const base = (): Notebook[] => [
  { id: 'pro', name: 'Pro', countMe: true, bills: [{ label: 'Salaire', value: -2000, transfer: 't1', day: 28 }] },
  { id: 'perso', name: 'Perso', countMe: true, bills: [] },
  { id: 'compte', name: 'Compte', countMe: true, parentId: 'perso', bills: [] },
]

describe('virements entre entités', () => {
  const linked = linkTransfer(base(), 'pro', base()[0].bills[0], 'compte')

  it('crée la moitié opposée dans le dossier choisi', () => {
    expect(linked.find((n) => n.id === 'compte')!.bills).toEqual([{ label: 'Salaire', value: 2000, day: 28, transfer: 't1' }])
    expect(peerOf(linked, 't1', 'pro')).toMatchObject({ folder: 'compte', index: 0 })
  })

  it('suit les changements et les déplacements', () => {
    const changed = linkTransfer(linked, 'pro', { label: 'Salaire', value: -2500, transfer: 't1' }, 'perso')
    expect(changed.find((n) => n.id === 'compte')!.bills).toEqual([])
    expect(changed.find((n) => n.id === 'perso')!.bills).toEqual([{ label: 'Salaire', value: 2500, transfer: 't1' }])
  })

  it('retire l’autre moitié quand le lien est enlevé', () => {
    expect(linkTransfer(linked, 'pro', { label: 'Salaire', value: -2000, transfer: 't1' }, undefined).find((n) => n.id === 'compte')!.bills).toEqual([])
  })

  it('refuse un dossier de la même entité', () => {
    const all = [...base(), { id: 'sous', name: 'Sous', countMe: true, parentId: 'pro', bills: [] }]
    expect(linkTransfer(all, 'pro', all[0].bills[0], 'sous').find((n) => n.id === 'sous')!.bills).toEqual([])
  })

  it('supprime la moitié restante d’un virement amputé', () => {
    expect(dropOrphanTransfers(linked, removeFolders(linked, ['pro'])).find((n) => n.id === 'compte')!.bills).toEqual([])
  })

  it('étend une sélection à l’autre moitié', () => {
    expect(withPeers(linked, [{ folder: 'pro', index: 0 }])).toEqual([{ folder: 'pro', index: 0 }, { folder: 'compte', index: 0 }])
  })
})
