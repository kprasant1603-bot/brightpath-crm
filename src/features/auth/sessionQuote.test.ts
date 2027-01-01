import { beforeEach, describe, expect, it } from 'vitest'
import {
  clearSessionQuote,
  getSessionQuote,
  sessionQuotes,
} from './sessionQuote'

describe('session quote selection', () => {
  beforeEach(() => {
    window.sessionStorage.clear()
    window.localStorage.clear()
    clearSessionQuote()
  })

  it('keeps the quote stable in a session and rotates it after sign-out', () => {
    const firstSessionQuote = getSessionQuote(true)

    expect(getSessionQuote()).toEqual(firstSessionQuote)
    clearSessionQuote()
    const nextSessionQuote = getSessionQuote(true)

    expect(nextSessionQuote).not.toEqual(firstSessionQuote)
    expect(sessionQuotes).toContainEqual(nextSessionQuote)
  })
})
