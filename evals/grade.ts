import type { EvalCase, ExpectedTrade } from './cases'

export interface RunOutput {
  answer: string
  toolCalls: string[]
  trades: ExpectedTrade[]
}

export interface Grade {
  passed: boolean
  failures: string[]
}

/**
 * Scores a run on what it achieved: the facts in the answer and the trades that
 * reached the server. The route taken is recorded but never graded.
 */
export function grade(evalCase: EvalCase, output: RunOutput): Grade {
  const answer = output.answer.replace(/[*_`]/g, '').replace(/[’‘]/g, "'")
  const expectedTrades = evalCase.trades ?? []

  const failures = [
    ...(answer.trim() ? [] : ['no answer']),
    ...(evalCase.answer ?? [])
      .filter((pattern) => !pattern.test(answer))
      .map((pattern) => `answer is missing ${pattern}`),
    ...(evalCase.forbidden ?? [])
      .filter((pattern) => pattern.test(answer))
      .map((pattern) => `answer contains ${pattern}`),
    ...(sameTrades(expectedTrades, output.trades)
      ? []
      : [
          `expected trades ${JSON.stringify(expectedTrades)}, got ${JSON.stringify(output.trades)}`,
        ]),
    ...(output.toolCalls.length > (evalCase.maxToolCalls ?? Infinity)
      ? [`used ${output.toolCalls.length} tools, allowed ${evalCase.maxToolCalls}`]
      : []),
  ]
  return { passed: failures.length === 0, failures }
}

function sameTrades(expected: ExpectedTrade[], actual: ExpectedTrade[]) {
  return (
    expected.length === actual.length &&
    expected.every((trade, index) => matches(trade, actual[index]))
  )
}

/** Values the server fills in when the model leaves them out. */
const DEFAULT_ARGS: Record<string, string> = { slippage: '0.5' }

function matches(expected: ExpectedTrade, actual: ExpectedTrade) {
  return (
    expected.tool === actual.tool &&
    Object.entries(expected.args).every(([name, value]) =>
      sameValue(value, actual.args[name]),
    ) &&
    Object.entries(actual.args).every(
      ([name, value]) =>
        name in expected.args || sameValue(DEFAULT_ARGS[name] ?? '', value),
    )
  )
}

/** Compares addresses without case, and amounts by value ("2" equals "2.0"). */
function sameValue(expected: string, actual: string | undefined) {
  if (actual === undefined || expected === '') return false
  if (expected.startsWith('0x')) {
    return expected.toLowerCase() === actual.toLowerCase()
  }
  return Number(expected) === Number(actual)
}
