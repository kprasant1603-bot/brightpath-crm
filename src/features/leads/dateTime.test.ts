import { describe, expect, it } from 'vitest'
import { isoToLocalDateTime, localDateTimeToIso } from './dateTime'

describe('local date-time conversion', () => {
  it('converts a local date-time using the browser timezone offset', () => {
    const localValue = '2026-11-16T13:15'

    expect(localDateTimeToIso(localValue)).toBe(
      new Date(localValue).toISOString(),
    )
  })

  it('formats an ISO timestamp for a local date-time input', () => {
    const timestamp = '2026-11-16T07:45:00.000Z'
    const expected = new Date(
      new Date(timestamp).getTime() -
        new Date(timestamp).getTimezoneOffset() * 60_000,
    )
      .toISOString()
      .slice(0, 16)

    expect(isoToLocalDateTime(timestamp)).toBe(expected)
  })

  it('rejects invalid date-time values', () => {
    expect(() => localDateTimeToIso('not-a-date')).toThrow(
      'Enter a valid local date and time.',
    )
  })
})
