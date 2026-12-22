import Anthropic from '@anthropic-ai/sdk'
import { describe, expect, it } from 'vitest'
import { CASES } from '../evals/cases'
import { ACCOUNTS } from '../evals/fixtures'
import { runTrial } from '../evals/trial'

const MODEL = 'claude-opus-5-6'
const transferCase = CASES.find(({ id }) => id === 'transfer')!

const reply = (content: unknown[], overrides = {}) => ({
  id: 'msg_1',
  type: 'message',
  role: 'assistant',
  model: MODEL,
  content,
  stop_reason: 'end_turn',
  stop_sequence: null,
  usage: { input_tokens: 100, output_tokens: 20 },
  ...overrides,
})
const text = (value: string) => ({ type: 'text', text: value })
const transfer = (amount: string) => ({
  type: 'tool_use',
  id: 'toolu_1',
  name: 'transfer-mon',
  input: { accountAddress: ACCOUNTS.recipient, amount },
})

/** An SDK client whose HTTP layer plays back scripted replies. */
function scripted(replies: unknown[], status = 200) {
  const requests: Array<{ tools?: Array<{ name: string }> }> = []
  const queue = replies.values()
  const anthropic = new Anthropic({
    apiKey: 'test',
    maxRetries: 0,
    fetch: async (_url, init) => {
      requests.push(JSON.parse(String(init?.body)))
      return new Response(JSON.stringify(queue.next().value), {
        status,
        headers: { 'content-type': 'application/json' },
      })
    },
  })
  return { anthropic, requests }
}

const run = (anthropic: Anthropic, arm: 'tools' | 'no-tools' = 'tools') =>
  runTrial(
    {
      anthropic,
      model: MODEL,
      effort: 'medium',
      threads: true,
      timeoutMs: 10_000,
    },
    { evalCase: transferCase, arm, rep: 0 },
  )

describe('runTrial', () => {
  it('passes a run that makes the right trade, and totals its usage', async () => {
    const { anthropic, requests } = scripted([
      reply([transfer('1.5')], { stop_reason: 'tool_use' }),
      reply([text('Sent 1.5 MON.')]),
    ])

    const row = await run(anthropic)

    expect(row).toMatchObject({
      status: 'graded',
      passed: true,
      inputTokens: 200,
      outputTokens: 40,
    })
    expect(JSON.stringify(row.transcript)).toContain('submitted successfully')
    expect(requests[0].tools).toHaveLength(21)
    expect(JSON.stringify(requests)).not.toMatch(/private.?key/i)
  })

  it('counts cached input, which the API reports separately', async () => {
    const usage = {
      input_tokens: 100,
      cache_read_input_tokens: 2000,
      cache_creation_input_tokens: 500,
      output_tokens: 20,
    }
    const { anthropic } = scripted([reply([text('Sent')], { usage })])

    expect(await run(anthropic)).toMatchObject({
      inputTokens: 2600,
      cachedTokens: 2000,
    })
  })

  it('fails a run that trades the wrong amount', async () => {
    const { anthropic } = scripted([
      reply([transfer('15')], { stop_reason: 'tool_use' }),
      reply([text('Sent.')]),
    ])

    expect(await run(anthropic)).toMatchObject({ passed: false })
  })

  it('offers no tools in the baseline', async () => {
    const { anthropic, requests } = scripted([reply([text("I can't.")])])

    expect(await run(anthropic, 'no-tools')).toMatchObject({ passed: false })
    expect(requests[0].tools ?? []).toEqual([])
  })

  it.each([
    ['a truncated answer', { stop_reason: 'max_tokens' }],
    ['an answer from another model', { model: 'claude-other' }],
  ])('records %s as an error, not a wrong answer', async (_name, overrides) => {
    const { anthropic } = scripted([reply([text('Sent')], overrides)])

    expect(await run(anthropic)).toMatchObject({ status: 'error' })
  })

  it('records an overloaded API as an error', async () => {
    const { anthropic } = scripted([{ type: 'error' }], 529)

    expect(await run(anthropic)).toMatchObject({ status: 'error' })
  })

  it.each([400, 401, 403, 404])(
    'stops the whole run on a %i',
    async (status) => {
      const { anthropic } = scripted([{ type: 'error' }], status)

      await expect(run(anthropic)).rejects.toThrow(Anthropic.APIError)
    },
  )
})
