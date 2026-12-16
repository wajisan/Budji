import { describe, expect, it } from 'vitest'
import { isSwipeRight } from './swipe'

const from = { x: 100, y: 300, time: 0 }

describe('balayage vers la droite', () => {
  it('accepte un geste franc de gauche à droite', () => {
    expect(isSwipeRight(from, { x: 200, y: 320, time: 200 })).toBe(true)
  })
  it('refuse un geste vers la gauche, trop court, trop lent ou surtout vertical', () => {
    expect(isSwipeRight(from, { x: 0, y: 300, time: 200 })).toBe(false)
    expect(isSwipeRight(from, { x: 140, y: 300, time: 200 })).toBe(false)
    expect(isSwipeRight(from, { x: 200, y: 300, time: 900 })).toBe(false)
    expect(isSwipeRight(from, { x: 200, y: 400, time: 200 })).toBe(false)
  })
  it('laisse le bord gauche au geste du téléphone', () => {
    expect(isSwipeRight({ ...from, x: 10 }, { x: 200, y: 300, time: 200 })).toBe(false)
  })
})
