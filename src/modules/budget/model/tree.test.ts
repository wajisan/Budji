import { describe, expect, it } from 'vitest'
import { balance, replaceSide, toDraft } from './bills'
import { readNotebooks, savable } from './storage'
import { detach, flatten, folderSideTotal, folderTotal, grandTotal, reparent } from './tree'
import type { Notebook } from './types'

const folder = (id: string, value: number, parentId?: string, countMe = true): Notebook => ({
  id, name: id, countMe, bills: [{ label: '', value }], ...(parentId ? { parentId } : {}),
})

const family = [folder('famille', -1000), folder('moi', -100, 'famille'), folder('pro', 3000, 'moi'), folder('voiture', -200, 'famille')]

describe('dossiers', () => {
  it('fait remonter le reste de chaque sous-dossier compté', () => {
    expect(folderTotal(family, family[1])).toBe(2900)
    expect(folderTotal(family, family[0])).toBe(1700)
    expect(grandTotal(family)).toBe(1700)
    expect(folderSideTotal(family, family[0], 'income')).toBe(3000)
    expect(folderSideTotal(family, family[0], 'expense')).toBe(1300)
    expect(grandTotal(family.map((n) => (n.id === 'voiture' ? { ...n, countMe: false } : n)))).toBe(1900)
  })

  it('refuse de déplacer un dossier dans sa propre descendance', () => {
    expect(reparent(family, 'famille', 'pro')).toBe(family)
    expect(reparent(family, 'pro', undefined).find((n) => n.id === 'pro')).not.toHaveProperty('parentId')
  })

  it('remonte les sous-dossiers d’un dossier supprimé', () => {
    const next = detach(family, 'moi')
    expect(next.find((n) => n.id === 'pro')?.parentId).toBe('famille')
    expect(grandTotal(next)).toBe(1800)
  })

  it('ramène à la racine un parent introuvable ou en boucle', () => {
    const read = readNotebooks([folder('a', 1, 'b'), folder('b', 1, 'a'), folder('c', 1, 'absent')])
    expect(flatten(read)).toHaveLength(3)
  })

  it('garde un dossier vide qui porte des sous-dossiers', () => {
    const empty = { id: 'p', name: 'Nouveau budget', countMe: true, bills: [] }
    expect(savable([empty, folder('enfant', 1, 'p')])).toHaveLength(2)
    expect(savable([empty])).toHaveLength(0)
  })

  it('compte une ligne annuelle au douzième et garde catégorie et période à l’édition', () => {
    const bills = [{ label: 'Assurance', value: -840, category: 'Assurances', period: 'year' as const }]
    expect(balance(bills)).toBe(-70)
    expect(replaceSide(bills, 'expense', bills.map(toDraft))).toEqual(bills)
    expect(readNotebooks([{ id: 'v', name: 'V', countMe: true, bills }])[0].bills).toEqual(bills)
  })
})
