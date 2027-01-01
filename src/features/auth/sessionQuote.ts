export type SessionQuote = {
  text: string
  attribution: string
}

export const sessionQuotes: readonly SessionQuote[] = [
  {
    text: 'Progress often begins with one patient question.',
    attribution: 'A mentor’s note',
  },
  {
    text: 'Being heard can make the next step feel possible.',
    attribution: 'A counsellor’s note',
  },
  {
    text: 'Small steps count when someone keeps showing up.',
    attribution: 'A guide’s note',
  },
  {
    text: 'Confidence grows where curiosity is welcomed.',
    attribution: 'An educator’s note',
  },
  {
    text: 'Returning to the conversation is a kind of courage.',
    attribution: 'A learner’s note',
  },
  {
    text: 'Clear guidance can turn uncertainty into a next step.',
    attribution: 'A mentor’s note',
  },
  {
    text: 'Consistency makes room for trust to take root.',
    attribution: 'A counsellor’s note',
  },
]

const activeQuoteKey = 'brightpath.active-session-quote'
const previousQuoteKey = 'brightpath.previous-session-quote'
let memoryQuoteIndex: number | null = null

function readQuoteIndex(value: string | null): number | null {
  if (value === null || !/^\d+$/.test(value)) {
    return null
  }
  const index = Number(value)
  return index < sessionQuotes.length ? index : null
}

function quoteAt(index: number): SessionQuote {
  const quote = sessionQuotes[index]
  if (!quote) {
    throw new Error('No session quote is available.')
  }
  return quote
}

export function getSessionQuote(startNewSession = false): SessionQuote {
  try {
    const activeIndex = readQuoteIndex(
      window.sessionStorage.getItem(activeQuoteKey),
    )
    if (!startNewSession && activeIndex !== null) {
      memoryQuoteIndex = activeIndex
      return quoteAt(activeIndex)
    }

    const previousIndex = readQuoteIndex(
      window.localStorage.getItem(previousQuoteKey),
    )
    const nextIndex =
      previousIndex === null ? 0 : (previousIndex + 1) % sessionQuotes.length
    window.sessionStorage.setItem(activeQuoteKey, String(nextIndex))
    window.localStorage.setItem(previousQuoteKey, String(nextIndex))
    memoryQuoteIndex = nextIndex
    return quoteAt(nextIndex)
  } catch {
    const activeIndex = !startNewSession ? memoryQuoteIndex : null
    if (activeIndex !== null) {
      return quoteAt(activeIndex)
    }
    memoryQuoteIndex =
      memoryQuoteIndex === null
        ? 0
        : (memoryQuoteIndex + 1) % sessionQuotes.length
    return quoteAt(memoryQuoteIndex)
  }
}

export function clearSessionQuote() {
  memoryQuoteIndex = null
  try {
    window.sessionStorage.removeItem(activeQuoteKey)
  } catch {
    return
  }
}
