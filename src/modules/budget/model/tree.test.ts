import { describe, expect, it } from 'vitest'
import { balance, fromDraft, toDraft } from './bills'
import { readNotebooks, savable } from './storage'
import { placeFolder, removalCount, removalText, removeFolders, entityOf, folderTrail, rootOf, flatten, folderSideTotal, folderTotal, grandTotal, reparent } from './tree'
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

  it('compte ce qu’une suppression emporte, sans compter deux fois', () => {
    const count = removalCount(family, [{ folder: 'pro', index: 0 }, { folder: 'famille', index: 0 }], ['moi'])
    expect(count).toEqual({ folders: 2, lines: 3 })
    expect(removalText(count)).toBe('2 dossiers et 3 lignes')
    expect(removalText({ folders: 1, lines: 0 })).toBe('1 dossier')
    expect(removalText({ folders: 0, lines: 1 })).toBe('1 ligne')
  })

  it('range un dossier avant ou après un autre, au besoin dans un autre parent', () => {
    const names = (all: Notebook[], parent: string) => all.filter((n) => n.parentId === parent).map((n) => n.id)
    expect(names(placeFolder(family, 'voiture', 'moi', 'before'), 'famille')).toEqual(['voiture', 'moi'])
    const moved = placeFolder(family, 'pro', 'voiture', 'after')
    expect(names(moved, 'famille')).toEqual(['moi', 'voiture', 'pro'])
    expect(placeFolder(family, 'moi', 'pro', 'before')).toBe(family)
    expect(placeFolder(family, 'moi', 'famille', 'before')).toBe(family)
  })

  it('supprime un dossier avec toute sa descendance', () => {
    const next = removeFolders(family, ['moi'])
    expect(next.some((n) => n.id === 'pro')).toBe(false)
    expect(next.every((n) => n.id !== 'moi')).toBe(true)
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

  it('garde l’ancienne catégorie à l’édition, sans l’afficher', () => {
    const bills = [{ label: 'Assurance', value: -70, category: 'Assurances', day: 5 }]
    expect(balance(bills)).toBe(-70)
    expect(bills.map(toDraft).map(fromDraft)).toEqual(bills)
    expect(readNotebooks([{ id: 'v', name: 'V', countMe: true, bills }])[0].bills).toEqual(bills)
  })
})

describe('entités', () => {
  it('trouve la racine d’un dossier', () => {
    expect(rootOf(family, 'pro')).toBe('famille')
    expect(rootOf(family, 'famille')).toBe('famille')
  })

  it('ne garde que la racine demandée et sa descendance, racine en premier', () => {
    const all = [folder('perso', 10), folder('pro', 20), folder('pro-client', 5, 'pro'), folder('perso-sport', 1, 'perso')]
    expect(entityOf(all, 'pro').map((n) => n.id)).toEqual(['pro', 'pro-client'])
    expect(entityOf(all, 'perso').map((n) => n.id)).toEqual(['perso', 'perso-sport'])
  })

  it('reste vide pour un dossier qui n\'est pas une racine', () => {
    expect(entityOf([folder('perso', 10), folder('sport', 1, 'perso')], 'sport')).toEqual([])
    expect(entityOf([folder('perso', 10)], 'inconnu')).toEqual([])
  })

  it('donne le chemin d’un dossier depuis sa racine', () => {
    expect(folderTrail(family, 'pro')).toBe('famille / moi / pro')
    expect(folderTrail(family, 'famille')).toBe('famille')
    expect(folderTrail(family, 'absent')).toBe('')
  })
})
