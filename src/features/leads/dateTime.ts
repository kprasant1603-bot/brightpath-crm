export function localDateTimeToIso(value: string): string {
  const date = new Date(value)
  if (!value || Number.isNaN(date.getTime())) {
    throw new Error('Enter a valid local date and time.')
  }
  return date.toISOString()
}

export function isoToLocalDateTime(value: string): string {
  const date = new Date(value)
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return localDate.toISOString().slice(0, 16)
}
