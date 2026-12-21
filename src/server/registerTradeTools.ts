import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { PublicClient } from 'viem'
import { transferMon, transferMonSchema } from '../tools/accountInfo'
import {
  buyFromCurveSchema,
  buyFromDexSchema,
  buyTokensFromCurve,
  buyTokensFromDex,
  exactOutBuyFromCurveSchema,
  exactOutBuyTokensFromCurve,
  sellToCurveSchema,
  sellToDexSchema,
  sellTokensToCurve,
  sellTokensToDex,
} from '../tools/tokenTrading'

const DESTRUCTIVE = { destructiveHint: true }

const defaultHandlers = {
  'transfer-mon': transferMon,
  'buy-tokens-from-curve': buyTokensFromCurve,
  'exact-out-buy-tokens-from-curve': exactOutBuyTokensFromCurve,
  'sell-tokens-to-curve': sellTokensToCurve,
  'buy-tokens-from-dex': buyTokensFromDex,
  'sell-tokens-to-dex': sellTokensToDex,
}

export type TradeHandlers = typeof defaultHandlers

/** Every tool that can move funds. */
export const TRADE_TOOL_NAMES: readonly string[] = Object.keys(defaultHandlers)

/**
 * Registers the tools that sign transactions with the server's own wallet.
 * Only call this for a transport that one trusted user controls, such as stdio.
 * @param overrides - Replacement handlers, so evals can record trades instead of signing
 */
export function registerTradeTools(
  server: McpServer,
  client: PublicClient,
  privateKey: string,
  overrides: Partial<TradeHandlers> = {},
) {
  const handlers: TradeHandlers = { ...defaultHandlers, ...overrides }

  server.tool(
    'transfer-mon',
    'Transfer MON to a Monad address',
    transferMonSchema,
    DESTRUCTIVE,
    async (params) =>
      handlers['transfer-mon'](client, { ...params, privateKey }),
  )
  server.tool(
    'buy-tokens-from-curve',
    'Buy tokens from bonding curve (only available in CURVE phase)',
    buyFromCurveSchema,
    DESTRUCTIVE,
    async (params) =>
      handlers['buy-tokens-from-curve'](client, { ...params, privateKey }),
  )
  server.tool(
    'exact-out-buy-tokens-from-curve',
    'Buy exact amount of tokens from bonding curve (only available in CURVE phase)',
    exactOutBuyFromCurveSchema,
    DESTRUCTIVE,
    async (params) =>
      handlers['exact-out-buy-tokens-from-curve'](client, {
        ...params,
        privateKey,
      }),
  )
  server.tool(
    'sell-tokens-to-curve',
    'Sell tokens to bonding curve (only available in CURVE phase)',
    sellToCurveSchema,
    DESTRUCTIVE,
    async (params) =>
      handlers['sell-tokens-to-curve'](client, { ...params, privateKey }),
  )
  server.tool(
    'buy-tokens-from-dex',
    'Buy tokens from DEX (only available in DEX phase)',
    buyFromDexSchema,
    DESTRUCTIVE,
    async (params) =>
      handlers['buy-tokens-from-dex'](client, { ...params, privateKey }),
  )
  server.tool(
    'sell-tokens-to-dex',
    'Sell tokens to DEX (only available in DEX phase)',
    sellToDexSchema,
    DESTRUCTIVE,
    async (params) =>
      handlers['sell-tokens-to-dex'](client, { ...params, privateKey }),
  )
}
