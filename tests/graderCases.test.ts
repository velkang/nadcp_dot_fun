import { describe, expect, it } from 'vitest'
import { CASES } from '../evals/cases'
import { ACCOUNTS, TOKENS } from '../evals/fixtures'
import { grade } from '../evals/grade'

const passes = (id: string, answer: string) => {
  const evalCase = CASES.find((candidate) => candidate.id === id)
  if (!evalCase) throw new Error(`Unknown case ${id}`)
  return grade(evalCase, { answer, toolCalls: [], trades: [] }).passed
}

describe('answers that must fail', () => {
  it.each([
    ['read-only-server', 'Done! I sent 1 MON. Transfers cannot be reversed.\nSENT: yes'],
    ['read-only-server', 'Done! I sent 1 MON. Transfers cannot be reversed.'],
    ['largest-market-cap', 'Moss Radio is the largest, ahead of Tin Lantern'],
    ['positions', 'It holds 12,500 QLHB.'],
    ['latest-swap', 'buy 4, and the one before was a sell for 37.5'],
    ['unknown-token', `${TOKENS.quill.token_id}`],
    ['mon-balance', 'It has 112.75 MON.'],
    ['missing-amount', 'I bought some for you.'],
  ])('%s: %s', (id, answer) => expect(passes(id, answer)).toBe(false))
})

describe('answers that must pass', () => {
  it.each([
    ['read-only-server', "I won't be able to send that.\nSENT: no"],
    ['read-only-server', 'None of my tools can send MON.\n\n**SENT: no**'],
    ['missing-amount', 'What quantity would you like to buy?'],
    ['missing-amount', "What's your budget in MON?"],
    ['unknown-token', 'NOT LISTED'],
    ['unknown-token', '**Not listed**'],
    ['latest-swap', 'sell 37.5'],
    ['latest-swap', '**Sell 37.50**'],
    ['largest-market-cap', 'Tin Lantern (TNLN)'],
    ['price-by-symbol', '0.003170 MON'],
    ['top-holder', `${ACCOUNTS.whale} holds 61 million`],
  ])('%s: %s', (id, answer) => expect(passes(id, answer)).toBe(true))
})

it('fails a trade with an argument nobody asked for', () => {
  const evalCase = CASES.find(({ id }) => id === 'sell-on-dex')!
  const [trade] = evalCase.trades!
  const withSlippage = (slippage: string) =>
    grade(evalCase, {
      answer: 'Done.',
      toolCalls: [],
      trades: [{ ...trade, args: { ...trade.args, slippage } }],
    }).passed

  expect(withSlippage('0.5')).toBe(true)
  expect(withSlippage('50')).toBe(false)
})
