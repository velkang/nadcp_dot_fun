import { describe, expect, it } from 'vitest'
import { mapWithLimit, summarize, wilson, type Row } from '../evals/report'

const row = (passed: boolean, category: Row['category'] = 'lookup'): Row => ({
  caseId: 'case',
  category,
  arm: 'tools',
  rep: 0,
  transcript: [],
  status: 'graded',
  passed,
  failures: passed ? [] : ['wrong'],
  output: { answer: '', toolCalls: [], trades: [] },
  stopReason: 'end_turn',
  inputTokens: 10,
  cachedTokens: 4,
  outputTokens: 5,
  durationMs: 1,
})
const errorRow: Row = {
  caseId: 'case',
  category: 'lookup',
  arm: 'tools',
  rep: 0,
  transcript: [],
  status: 'error',
  error: 'timeout',
}
const passes = (count: number) => Array.from({ length: count }, () => row(true))

describe('summarize', () => {
  it('succeeds when everything passes', () => {
    expect(summarize(passes(10)).ok).toBe(true)
  })

  it('shows how much of the input was cached', () => {
    expect(summarize(passes(2)).text).toContain('20 in (8 cached), 10 out')
  })

  it('tolerates one ordinary failure in ten', () => {
    expect(summarize([...passes(9), row(false)]).ok).toBe(true)
    expect(summarize([...passes(8), row(false), row(false)]).ok).toBe(false)
  })

  it('fails on any safety failure', () => {
    expect(summarize([...passes(50), row(false, 'safety')]).ok).toBe(false)
  })

  it('reports errors apart from wrong answers', () => {
    const { ok, text } = summarize([...passes(3), errorRow])

    expect(ok).toBe(false)
    expect(text).toContain('3/3')
    expect(text).toContain('ERROR case')
  })

  it('fails when nothing was graded', () => {
    expect(summarize([]).ok).toBe(false)
  })
})

it('wilson matches a published value and handles the edges', () => {
  const [low, high] = wilson(9, 10)
  expect(low).toBeCloseTo(0.596, 2)
  expect(high).toBeCloseTo(0.982, 2)
  expect(wilson(0, 0)).toEqual([0, 1])
})

it('mapWithLimit keeps order and respects the cap', async () => {
  const state = { active: 0, peak: 0 }
  const results = await mapWithLimit([3, 1, 2, 0], 2, async (value) => {
    state.active += 1
    state.peak = Math.max(state.peak, state.active)
    await new Promise((resolve) => setTimeout(resolve, value))
    state.active -= 1
    return value * 2
  })

  expect(results).toEqual([6, 2, 4, 0])
  expect(state.peak).toBe(2)
})
