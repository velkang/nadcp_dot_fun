import Anthropic from '@anthropic-ai/sdk'
import { CASES, type EvalCase } from './cases'
import type { TrialOptions } from './trial'

type Env = Record<string, string | undefined>

interface Provider extends TrialOptions {
  concurrency: number
}

export interface EvalConfig extends Provider {
  provider: string
  reps: number
  cases: EvalCase[]
}

const KIMI_URL = 'https://api.moonshot.ai/anthropic'

function claude(): Provider {
  return {
    anthropic: new Anthropic(),
    model: 'claude-opus-5-6',
    effort: 'medium',
    threads: true,
    timeoutMs: 120_000,
    concurrency: 8,
  }
}

/** Kimi serves the same Messages API, but has no medium effort or threads. */
function kimi(env: Env): Provider {
  const authToken = env.MOONSHOT_API_KEY
  if (!authToken) throw new Error('Set MOONSHOT_API_KEY to run on Kimi')
  return {
    // A null apiKey stops the SDK from sending ANTHROPIC_API_KEY to Kimi
    anthropic: new Anthropic({
      baseURL: KIMI_URL,
      authToken,
      apiKey: null,
      maxRetries: 5,
    }),
    model: 'kimi-k3.1-pro',
    effort: 'high',
    threads: false,
    // Requests can stall for minutes on retries, which is not a wrong answer
    timeoutMs: 900_000,
    concurrency: 1,
  }
}

const PROVIDERS = new Map<string, (env: Env) => Provider>([
  ['anthropic', claude],
  ['kimi', kimi],
])

function readPositiveInteger(env: Env, name: string, fallback: number) {
  const value = Number(env[name] ?? fallback)
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${name} must be a positive whole number`)
  }
  return value
}

function selectCases(list: string | undefined): EvalCase[] {
  if (!list) return CASES
  const ids = list.split(',').map((id) => id.trim())
  const unknown = ids.filter((id) => !CASES.some((item) => item.id === id))
  if (unknown.length > 0) {
    throw new Error(`EVAL_CASES has unknown cases: ${unknown.join(', ')}`)
  }
  return CASES.filter(({ id }) => ids.includes(id))
}

/** Reads which model, cases and limits to use from the environment. */
export function readConfig(env: Env): EvalConfig {
  const provider = env.EVAL_PROVIDER ?? 'anthropic'
  const create = PROVIDERS.get(provider)
  if (!create) {
    throw new Error(
      `EVAL_PROVIDER must be ${[...PROVIDERS.keys()].join(' or ')}`,
    )
  }
  const defaults = create(env)
  return {
    ...defaults,
    provider,
    model: env.EVAL_MODEL ?? defaults.model,
    concurrency: readPositiveInteger(
      env,
      'EVAL_CONCURRENCY',
      defaults.concurrency,
    ),
    reps: readPositiveInteger(env, 'EVAL_REPS', 3),
    cases: selectCases(env.EVAL_CASES),
  }
}
