import { createPublicClient, http } from 'viem'
import { monadTestnet } from 'viem/chains'
import { initializeMcpApiHandler } from '../lib/mcp-api-handler'
import { registerReadTools } from '../src/server/registerReadTools'

// Create a public client to interact with the Monad testnet
const publicClient = createPublicClient({
  chain: monadTestnet,
  transport: http(),
})

// This endpoint has no authentication, so it must never register trade tools:
// anyone who can reach it could spend from the server's wallet.
export const mcpHandler = initializeMcpApiHandler((server) =>
  registerReadTools(server, publicClient),
)
