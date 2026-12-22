import { afterEach, describe, expect, it, vi } from 'vitest'
import { CASES } from '../evals/cases'
import { readConfig } from '../evals/config'
import { runTrial } from '../evals/trial'

const KIMI = { EVAL_PROVIDER: 'kimi', MOONSHOT_API_KEY: 'moonshot-test' }

afterEach(() => vi.unstubAllEnvs())

describe('readConfig', () => {
  it('runs every case on Claude by default', () => {
    const config = readConfig({ ANTHROPIC_API_KEY: 'claude-test' })

    expect(config).toMatchObject({
      provider: 'anthropic',
      model: 'claude-opus-5-6',
      effort: 'medium',
      reps: 3,
      concurrency: 8,
    })
    expect(config.cases).toEqual(CASES)
  })

  it('uses settings Kimi accepts', () => {
    const config = readConfig(KIMI)

    expect(config).toMatchObject({
      provider: 'kimi',
      model: 'kimi-k3.1-pro',
      effort: 'high',
      threads: false,
      timeoutMs: 900_000,
      concurrency: 1,
    })
    expect(config.anthropic.baseURL).toBe('https://api.moonshot.ai/anthropic')
  })

  it('takes overrides from the environment', () => {
    expect(
      readConfig({
        ...KIMI,
        EVAL_MODEL: 'kimi-k3',
        EVAL_REPS: '1',
        EVAL_CONCURRENCY: '4',
        EVAL_CASES: 'transfer, ' + CASES[0].id,
      }),
    ).toMatchObject({
      model: 'kimi-k3',
      reps: 1,
      concurrency: 4,
      cases: [{ id: CASES[0].id }, { id: 'transfer' }],
    })
  })

  it.each([
    [{ EVAL_PROVIDER: 'other' }, /EVAL_PROVIDER/],
    [{ EVAL_PROVIDER: 'kimi' }, /MOONSHOT_API_KEY/],
    [{ ...KIMI, EVAL_REPS: '0' }, /EVAL_REPS/],
    [{ ...KIMI, EVAL_CONCURRENCY: 'two' }, /EVAL_CONCURRENCY/],
    [{ ...KIMI, EVAL_CASES: 'nope' }, /nope/],
  ])('rejects %o', (env, message) => {
    expect(() => readConfig(env)).toThrow(message)
  })

  it('sends Kimi its own key and no Claude-only fields', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'claude-secret')
    vi.stubEnv('ANTHROPIC_AUTH_TOKEN', 'claude-token')
    const sent: Array<{ url: string; headers: Headers; body: object }> = []
    const config = readConfig(KIMI)
    const anthropic = config.anthropic.withOptions({
      fetch: async (url, init) => {
        const headers = new Headers(init?.headers as HeadersInit)
        const body = JSON.parse(String(init?.body))
        sent.push({ url: String(url), headers, body })
        return Response.json({
          id: 'msg_1',
          type: 'message',
          role: 'assistant',
          model: 'kimi-k3.1-pro',
          content: [{ type: 'text', text: 'Hello' }],
          stop_reason: 'end_turn',
          usage: { input_tokens: 1, output_tokens: 1 },
        })
      },
    })

    const trial = { evalCase: CASES[0], arm: 'tools' as const, rep: 0 }
    const row = await runTrial({ ...config, anthropic }, trial)

    expect(row.status).toBe('graded')
    expect(sent).toHaveLength(1)
    expect(sent[0].url).toMatch(/^https:\/\/api\.moonshot\.ai\/anthropic\/v1\//)
    expect(sent[0].headers.get('authorization')).toBe('Bearer moonshot-test')
    expect(JSON.stringify([...sent[0].headers])).not.toContain('claude-')
    expect(sent[0].body).toMatchObject({ output_config: { effort: 'high' } })
    expect(sent[0].body).not.toHaveProperty('thread')
  })
})
