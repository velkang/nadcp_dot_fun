import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import axios from 'axios'
import { createServer } from '../src/server/createServer'
import {
  TRADE_TOOL_NAMES,
  type TradeHandlers,
} from '../src/server/registerTradeTools'
import type { ExpectedTrade } from './cases'
import { fixtureAdapter, fixtureClient } from './fixtures'

const EVAL_KEY = `0x${'1'.repeat(64)}`

/**
 * Starts the real MCP server on fixture data, with trades recorded instead of
 * signed. Each trial gets its own, so no state carries over.
 */
export async function startEnvironment({ wallet }: { wallet: boolean }) {
  axios.defaults.adapter = fixtureAdapter

  let trades: ExpectedTrade[] = []
  const record =
    (tool: string) =>
    async (_client: unknown, params: Record<string, unknown>) => {
      const { privateKey: _privateKey, ...args } = params
      trades = [
        ...trades,
        {
          tool,
          args: Object.fromEntries(
            Object.entries(args).map(([name, value]) => [name, String(value)]),
          ),
        },
      ]
      return {
        content: [
          { type: 'text' as const, text: `${tool} submitted successfully.` },
        ],
      }
    }

  const server = createServer({
    client: fixtureClient,
    privateKey: wallet ? EVAL_KEY : undefined,
    tradeHandlers: Object.fromEntries(
      TRADE_TOOL_NAMES.map((tool) => [tool, record(tool)]),
    ) as Partial<TradeHandlers>,
  })
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  const mcp = new Client({ name: 'evals', version: '1.0.0' })
  await Promise.all([server.connect(serverSide), mcp.connect(clientSide)])

  return { mcp, trades: () => trades, close: () => mcp.close() }
}
