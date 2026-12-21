import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { createPublicClient, http } from 'viem'
import { monadTestnet } from 'viem/chains'
import { createServer } from './server/createServer'
import { loadPrivateKey } from './server/wallet'

/**
 * Starts the MCP server on stdio.
 * Trade tools are available only when PRIVATE_KEY is set in the environment.
 */
async function main() {
  const client = createPublicClient({ chain: monadTestnet, transport: http() })
  const privateKey = loadPrivateKey()
  const server = createServer({ client, privateKey })

  await server.connect(new StdioServerTransport())

  // stdout carries the protocol, so status goes to stderr
  console.error(
    `Nad.fun MCP Server running on stdio (${
      privateKey ? 'trading enabled' : 'read-only'
    })`,
  )
}

main().catch((error) => {
  console.error('Error running MCP server:', error)
  process.exit(1)
})
