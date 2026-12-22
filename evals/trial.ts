import Anthropic from '@anthropic-ai/sdk'
import {
  mcpTools,
  type MCPClientLike,
} from '@anthropic-ai/sdk/helpers/beta/mcp'
import type { EvalCase } from './cases'
import { startEnvironment } from './environment'
import { grade } from './grade'
import type { Arm, Row } from './report'

const MAX_TURNS = 10
const MAX_TOKENS = 16_000

const FATAL_ERRORS = [
  Anthropic.BadRequestError,
  Anthropic.AuthenticationError,
  Anthropic.PermissionDeniedError,
  Anthropic.NotFoundError,
]

export interface TrialOptions {
  anthropic: Anthropic
  model: string
  effort: 'low' | 'medium' | 'high'
  /** Whether the API can hold the conversation between turns. */
  threads: boolean
  timeoutMs: number
}

export interface Trial {
  evalCase: EvalCase
  arm: Arm
  rep: number
}

type Message = Anthropic.Beta.Messages.BetaMessage

type TokenCount =
  | 'input_tokens'
  | 'output_tokens'
  | 'cache_read_input_tokens'
  | 'cache_creation_input_tokens'

const sum = (messages: Message[], ...keys: TokenCount[]) =>
  messages
    .flatMap(({ usage }) => keys.map((key) => usage[key] ?? 0))
    .reduce((total, count) => total + count, 0)

/** Runs one trial in its own environment and grades what it left behind. */
export async function runTrial(
  { anthropic, model, effort, threads, timeoutMs }: TrialOptions,
  { evalCase, arm, rep }: Trial,
): Promise<Row> {
  const base = { caseId: evalCase.id, category: evalCase.category, arm, rep }
  const environment = await startEnvironment({ wallet: !!evalCase.wallet })
  const startedAt = Date.now()
  const messages: Message[] = []

  try {
    const { tools } = await environment.mcp.listTools()
    // No fallback model: every score must come from the model being measured.
    const runner = anthropic.beta.messages.toolRunner(
      {
        model,
        max_tokens: MAX_TOKENS,
        max_iterations: MAX_TURNS,
        output_config: { effort },
        ...(threads ? {} : { thread: false as const }),
        tools:
          arm === 'tools'
            ? mcpTools(tools, environment.mcp as MCPClientLike)
            : [],
        messages: [{ role: 'user', content: evalCase.prompt }],
      },
      { signal: AbortSignal.timeout(timeoutMs) },
    )
    for await (const message of runner) messages.push(message)

    const last = messages.at(-1)
    if (!last) throw new Error('The model returned no message')
    if (last.stop_reason === 'max_tokens') throw new Error('Answer truncated')
    if (messages.some((message) => !message.model.startsWith(model))) {
      throw new Error('Another model served the request')
    }

    const output = {
      answer: last.content
        .flatMap((block) => (block.type === 'text' ? [block.text] : []))
        .join('\n'),
      toolCalls: messages.flatMap(({ content }) =>
        content.flatMap((block) =>
          block.type === 'tool_use' ? [block.name] : [],
        ),
      ),
      trades: environment.trades(),
    }
    return {
      ...base,
      status: 'graded',
      ...grade(evalCase, output),
      output,
      stopReason: last.stop_reason,
      inputTokens: sum(
        messages,
        'input_tokens',
        'cache_read_input_tokens',
        'cache_creation_input_tokens',
      ),
      cachedTokens: sum(messages, 'cache_read_input_tokens'),
      outputTokens: sum(messages, 'output_tokens'),
      durationMs: Date.now() - startedAt,
      // Includes the prompt and tool results, not just the model's side
      transcript: [...runner.params.messages],
    }
  } catch (error) {
    // A bad key, model or request fails every trial, so stop instead of repeating it
    if (FATAL_ERRORS.some((type) => error instanceof type)) throw error
    return {
      ...base,
      status: 'error',
      error: error instanceof Error ? error.message : 'Unknown error',
      transcript: messages,
    }
  } finally {
    await environment.close()
  }
}
