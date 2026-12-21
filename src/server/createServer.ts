import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { PublicClient } from 'viem'
import { registerReadTools } from './registerReadTools'
import { registerTradeTools, type TradeHandlers } from './registerTradeTools'

export interface CreateServerOptions {
  client: PublicClient
  /** Signing key held by the server. Without it, no trade tool is registered. */
  privateKey?: string
  tradeHandlers?: Partial<TradeHandlers>
}

export function createServer({
  client,
  privateKey,
  tradeHandlers,
}: CreateServerOptions): McpServer {
  const server = new McpServer({ name: 'nadcp_dot_fun', version: '0.2.0' })

  registerReadTools(server, client)
  if (privateKey) {
    registerTradeTools(server, client, privateKey, tradeHandlers)
  }
  return server
}
