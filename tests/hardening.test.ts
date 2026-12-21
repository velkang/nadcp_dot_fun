import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { HttpRequestError, type PublicClient } from 'viem'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { startEnvironment } from '../evals/environment'
import { ACCOUNTS } from '../evals/fixtures'
import { describeError } from '../src/server/errors'
import { createServer } from '../src/server/createServer'
import { TRADE_TOOL_NAMES } from '../src/server/registerTradeTools'
import { connect, TEST_KEY } from './helpers'

const rpcError = () =>
  new HttpRequestError({ url: 'https://rpc.example/v2/SECRET', status: 429 })

afterEach(() => vi.restoreAllMocks())

describe('errors', () => {
  it('drops the RPC URL, which contains the Alchemy key', () => {
    expect(rpcError().message).toContain('SECRET')
    expect(describeError(rpcError())).not.toContain('SECRET')
  })

  it('redacts URLs in ordinary errors and handles unknown values', () => {
    expect(describeError(new Error('bad https://a.b/SECRET now'))).toBe(
      'bad [url] now',
    )
    expect(describeError('x')).toBe('Unknown error')
  })

  it('keeps the key out of a failed transfer', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const client = {
      getBalance: async () => {
        throw rpcError()
      },
    } as unknown as PublicClient
    const mcp = await connect(createServer({ client, privateKey: TEST_KEY }))

    const result = await mcp.callTool({
      name: 'transfer-mon',
      arguments: { accountAddress: ACCOUNTS.recipient, amount: '1' },
    })

    expect(JSON.stringify(result)).toContain('Error transferring MON')
    expect(JSON.stringify([result, log.mock.calls])).not.toContain('SECRET')
  })
})

it('ignores a .env file in the directory it starts from', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'nadcp-'))
  writeFileSync(path.join(directory, '.env'), 'NADCP_ENV_PROBE=loaded\n')
  vi.spyOn(process, 'cwd').mockReturnValue(directory)
  vi.resetModules()

  await import('../src/api/nadfunRpc')
  rmSync(directory, { recursive: true })

  expect(process.env.NADCP_ENV_PROBE).toBeUndefined()
})

describe('tool inputs', () => {
  it.each([
    ['token-stats', { tokenAddress: '../search/x?y=1#' }],
    ['token-market', { tokenAddress: '../../order/market_cap' }],
    ['account-positions', { accountAddress: '..' }],
    ['transfer-mon', { accountAddress: 'vitalik.eth', amount: '1' }],
    ['search-tokens', { query: '..' }],
  ])('%s rejects %o', async (name, args) => {
    const { mcp, trades, close } = await startEnvironment({ wallet: true })

    const outcome = await mcp
      .callTool({ name, arguments: args })
      .then((result) => (result.isError ? 'rejected' : 'accepted'))
      .catch(() => 'rejected')

    expect(outcome).toBe('rejected')
    expect(trades()).toEqual([])
    await close()
  })
})

it('marks exactly the trade tools as destructive', async () => {
  const mcp = await connect(
    createServer({ client: {} as PublicClient, privateKey: TEST_KEY }),
  )
  const { tools } = await mcp.listTools()

  const named = (flag: 'destructiveHint' | 'readOnlyHint') =>
    tools.filter((tool) => tool.annotations?.[flag]).map(({ name }) => name)
  expect(named('destructiveHint').sort()).toEqual([...TRADE_TOOL_NAMES].sort())
  expect(named('readOnlyHint')).toHaveLength(15)
})
