import { describe, expect, it, vi } from 'vitest'
import type { PublicClient } from 'viem'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { createServer } from '../src/server/createServer'
import { TRADE_TOOL_NAMES } from '../src/server/registerTradeTools'
import { connect, TEST_KEY } from './helpers'

const client = {} as PublicClient
const RECIPIENT = '0x2222222222222222222222222222222222222222'

const registered = vi.hoisted(
  () => [] as Array<(server: McpServer) => void>,
)
vi.mock('@/lib/mcp-api-handler', () => ({
  initializeMcpApiHandler: (register: (server: McpServer) => void) => {
    registered.push(register)
    return () => undefined
  },
}))
vi.mock('../lib/mcp-api-handler', () => ({
  initializeMcpApiHandler: (register: (server: McpServer) => void) => {
    registered.push(register)
    return () => undefined
  },
}))

const toolNames = async (server: McpServer) =>
  (await (await connect(server)).listTools()).tools.map((tool) => tool.name)

describe('tool exposure', () => {
  it('exposes no trade tools without a wallet', async () => {
    const names = await toolNames(createServer({ client }))

    expect(names).toHaveLength(15)
    expect(names.filter((name) => TRADE_TOOL_NAMES.includes(name))).toEqual([])
  })

  it('adds the trade tools when a wallet is configured', async () => {
    const names = await toolNames(createServer({ client, privateKey: TEST_KEY }))

    expect(names).toHaveLength(21)
    expect(names).toEqual(expect.arrayContaining([...TRADE_TOOL_NAMES]))
  })

  it('never asks the model for a secret', async () => {
    const mcp = await connect(createServer({ client, privateKey: TEST_KEY }))
    const { tools } = await mcp.listTools()

    expect(JSON.stringify(tools)).not.toMatch(/private.?key|mnemonic|seed.?phrase/i)
  })

  it('keeps the unauthenticated HTTP server read-only even if a key is set', async () => {
    vi.stubEnv('PRIVATE_KEY', TEST_KEY)
    await import('../app/mcp')
    const server = new McpServer({ name: 'http', version: '1.0.0' })
    registered.forEach((register) => register(server))

    const names = await toolNames(server)
    vi.unstubAllEnvs()

    expect(names).toHaveLength(15)
    expect(names).not.toContain('transfer-mon')
  })
})

describe('signing', () => {
  it('signs with the server wallet and ignores a key sent by the model', async () => {
    const transfer = vi.fn(async () => ({
      content: [{ type: 'text' as const, text: 'sent' }],
    }))
    const mcp = await connect(
      createServer({
        client,
        privateKey: TEST_KEY,
        tradeHandlers: { 'transfer-mon': transfer },
      }),
    )

    await mcp.callTool({
      name: 'transfer-mon',
      arguments: {
        accountAddress: RECIPIENT,
        amount: '1',
        privateKey: '0xattacker',
      },
    })

    expect(transfer).toHaveBeenCalledWith(client, {
      accountAddress: RECIPIENT,
      amount: '1',
      privateKey: TEST_KEY,
    })
  })
})
