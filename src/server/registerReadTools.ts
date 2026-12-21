import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import type { PublicClient } from 'viem'
import {
  accountCreatedTokensSchema,
  accountPositionsSchema,
  getAccountCreatedTokens,
  getAccountPositions,
  getMonBalance,
  getMonBalanceSchema,
} from '../tools/accountInfo'
import {
  getMarketTypeComparisonTool,
  getMarketTypeInfoTool,
  getTokenMarketPhaseTool,
  marketTypeComparisonSchema,
  marketTypeInfoSchema,
  tokenMarketPhaseSchema,
} from '../tools/marketInfo'
import {
  getTokenChart,
  getTokenHolders,
  getTokenMarket,
  getTokenSwapHistory,
  tokenChartSchema,
  tokenHoldersSchema,
  tokenMarketSchema,
  tokenSwapHistorySchema,
} from '../tools/tokenDetails'
import {
  listTokensByCreationTime,
  listTokensByCreationTimeSchema,
  listTokensByLatestTrade,
  listTokensByLatestTradeSchema,
  listTokensByMarketCap,
  listTokensByMarketCapSchema,
} from '../tools/tokenListing'
import { searchTokens, searchTokensSchema } from '../tools/tokenSearch'
import { getTokenStats, tokenStatsSchema } from '../tools/tokenStats'

const READ_ONLY = { readOnlyHint: true }

/** Registers the tools that only read public data. Safe without a wallet. */
export function registerReadTools(server: McpServer, client: PublicClient) {
  registerAccountTools(server, client)
  registerListingTools(server, client)
  registerTokenTools(server, client)
  registerMarketTools(server, client)
}

function registerAccountTools(server: McpServer, client: PublicClient) {
  server.tool(
    'get-mon-balance',
    'Get MON balance for a Monad address',
    getMonBalanceSchema,
    READ_ONLY,
    async (params) => getMonBalance(client, params),
  )
  server.tool(
    'account-positions',
    'Get token positions held by an account',
    accountPositionsSchema,
    READ_ONLY,
    async (params) => getAccountPositions(client, params),
  )
  server.tool(
    'account-created-tokens',
    'Get tokens created by a specific account',
    accountCreatedTokensSchema,
    READ_ONLY,
    async (params) => getAccountCreatedTokens(client, params),
  )
}

function registerListingTools(server: McpServer, client: PublicClient) {
  server.tool(
    'search-tokens',
    'Search for tokens on Nad.fun by name or symbol',
    searchTokensSchema,
    READ_ONLY,
    async (params) => searchTokens(client, params.query),
  )
  server.tool(
    'list-tokens-by-creation-time',
    'Get tokens ordered by creation time (newest first)',
    listTokensByCreationTimeSchema,
    READ_ONLY,
    async (params) => listTokensByCreationTime(client, params),
  )
  server.tool(
    'list-tokens-by-market-cap',
    'Get tokens ordered by market cap (highest first)',
    listTokensByMarketCapSchema,
    READ_ONLY,
    async (params) => listTokensByMarketCap(client, params),
  )
  server.tool(
    'list-tokens-by-latest-trade',
    'Get tokens ordered by latest trade time',
    listTokensByLatestTradeSchema,
    READ_ONLY,
    async (params) => listTokensByLatestTrade(client, params),
  )
}

function registerTokenTools(server: McpServer, client: PublicClient) {
  server.tool(
    'token-stats',
    'Get detailed stats for a specific Nad.fun token',
    tokenStatsSchema,
    READ_ONLY,
    async (params) => getTokenStats(client, params),
  )
  server.tool(
    'token-chart',
    'Get chart data for a specific token',
    tokenChartSchema,
    READ_ONLY,
    async (params) => getTokenChart(client, params),
  )
  server.tool(
    'token-swap-history',
    'Get swap history for a specific token',
    tokenSwapHistorySchema,
    READ_ONLY,
    async (params) => getTokenSwapHistory(client, params),
  )
  server.tool(
    'token-market',
    'Get market information for a specific token',
    tokenMarketSchema,
    READ_ONLY,
    async (params) => getTokenMarket(client, params),
  )
  server.tool(
    'token-holders',
    'Get list of holders for a specific token',
    tokenHoldersSchema,
    READ_ONLY,
    async (params) => getTokenHolders(client, params),
  )
}

function registerMarketTools(server: McpServer, client: PublicClient) {
  server.tool(
    'market-type-info',
    'Get detailed information about a specific market type (CURVE or DEX)',
    marketTypeInfoSchema,
    READ_ONLY,
    async (params) => getMarketTypeInfoTool(client, params),
  )
  server.tool(
    'market-type-comparison',
    'Get a comparison between CURVE and DEX market types',
    marketTypeComparisonSchema,
    READ_ONLY,
    async (params) => getMarketTypeComparisonTool(client, params),
  )
  server.tool(
    'token-market-phase',
    "Get detailed information about a token's current market phase",
    tokenMarketPhaseSchema,
    READ_ONLY,
    async (params) => getTokenMarketPhaseTool(client, params),
  )
}
