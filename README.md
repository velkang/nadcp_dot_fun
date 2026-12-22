# Naddotfun MCP Server built using Next.js

This project provides a Model Context Protocol (MCP) server for interacting with the Nad.fun platform on the Monad blockchain, built using Next.js and Server-Sent Events (SSE).

It runs in two modes:

| Mode | Tools | Wallet |
| --- | --- | --- |
| HTTP (SSE) | 15 read-only tools | Never. The endpoint has no authentication, so it cannot trade. |
| stdio (local) | 15 read-only tools, plus 6 trade tools when `PRIVATE_KEY` is set | Held by the server process |

> **Status:** as of December 2026 the Nad.fun testnet API (`testnet-v3-api.nad.fun`) no longer resolves, and the trading contracts below have no code on the current Monad testnet. Live calls fail until these are pointed at a new deployment. The tests and evals use fixtures and still run.

## Table of Contents

- [Features](#features)
- [Available Tools](#available-tools)
  - [Wallet Operations](#wallet-operations)
  - [Token Search and Information](#token-search-and-information)
  - [Account Information](#account-information)
  - [Token Listings](#token-listings)
  - [Token Details](#token-details)
  - [Market Information](#market-information)
  - [Token Trading](#token-trading)
- [Tests and Evals](#tests-and-evals)
- [Connecting to this MCP Server](#connecting-to-this-mcp-server)
  - [Local, with or without trading](#local-with-or-without-trading)
  - [Over HTTP, read-only](#over-http-read-only)

## Features

- Implements the MCP protocol via Server-Sent Events
- Provides tools for interacting with Nad.fun on Monad blockchain
- Supports token searching, market information, token trading, and more

## Available Tools

The server provides the following Nad.fun tools:

### Wallet Operations

- `get-mon-balance`: Check MON balance for a Monad address
- `transfer-mon`: Transfer MON to another Monad address (needs a wallet)

### Token Search and Information

- `search-tokens`: Search for tokens by name or symbol
- `token-stats`: Get detailed stats for a specific token

### Account Information

- `account-positions`: Get token positions held by an account
- `account-created-tokens`: Get tokens created by a specific account

### Token Listings

- `list-tokens-by-creation-time`: Get tokens ordered by creation time
- `list-tokens-by-market-cap`: Get tokens ordered by market cap
- `list-tokens-by-latest-trade`: Get tokens ordered by latest trade time

### Token Details

- `token-chart`: Get chart data for a specific token
- `token-swap-history`: Get swap history for a specific token
- `token-market`: Get market information for a specific token
- `token-holders`: Get list of holders for a specific token

### Market Information

- `market-type-info`: Get information about a specific market type
- `market-type-comparison`: Compare CURVE and DEX market types
- `token-market-phase`: Get information about a token's market phase

### Token Trading

These need a wallet, so they exist only in stdio mode.

- `buy-tokens-from-curve`: Buy tokens from bonding curve (CURVE phase)
- `exact-out-buy-tokens-from-curve`: Buy exact amount of tokens from bonding curve
- `sell-tokens-to-curve`: Sell tokens to bonding curve (CURVE phase)
- `buy-tokens-from-dex`: Buy tokens from DEX (DEX phase)
- `sell-tokens-to-dex`: Sell tokens to DEX (DEX phase)

## Technical Details

### Contract Integration

This MCP server was built for these Nad.fun contracts on Monad testnet:

- **BondingCurve**: `0x52D34d8536350Cd997bCBD0b9E9d722452f341F5`
- **BondingCurveRouter**: `0x4F5A3518F082275edf59026f72B66AC2838c0414`
- **DexRouter**: `0x4FBDC27FAE5f99E7B09590bEc8Bf20481FCf9551`
- **Factory**: `0x961235a9020B05C44DF1026D956D1F4D78014276`
- **WMON**: `0x760AfE86e5de5fa0Ee542fc7B7B713e1c5425701`

### Trading Phases

- **CURVE Phase**: Tokens are sold through bonding curve mechanism

  - Use `buy-tokens-from-curve` or `sell-tokens-to-curve`
  - Tokens cannot be transferred between wallets
  - Price follows mathematical formula

- **DEX Phase**: Tokens are traded on decentralized exchange
  - Use `buy-tokens-from-dex` or `sell-tokens-to-dex`
  - Tokens can be freely transferred
  - Price determined by market supply and demand

### Security Features

- The private key is read from the server's environment. No tool accepts one, so it never enters the model's context or a client's logs
- `.env` files are ignored in stdio mode, so another project's key cannot enable trading by accident
- RPC errors are shortened before they reach the model or a log, because the RPC URL contains your Alchemy key
- Trade tools are marked destructive, so clients can ask before each one. There is **no spending limit**: keep per-call approval on, since token descriptions are written by strangers and may try to trigger a transfer
- Without a valid key, trade tools are not registered at all
- 5% slippage protection on bonding curve trades. **DEX trades have none**: the `slippage` input is not enforced yet
- Gas limit protection (300,000 gas)
- Deadline protection (5 minutes)
- Real-time balance checking

## Setup

### Environment Variables

Before using this MCP server, you need to set up the following environment variables:

1. **PRIVATE_KEY** (stdio only, optional): enables trading. Use a dedicated testnet wallet that holds only what you can afford to lose.

2. **ALCHEMY_API_KEY** (trading only): Your Alchemy API key for Monad testnet

   ```bash
   ALCHEMY_API_KEY="your_alchemy_api_key_here"
   ```

3. **REDIS_REMOTE_REDIS_URL** (HTTP only): Redis connection URL for session management

   **Option 1: Local Redis**

   Install Redis using Homebrew:

   ```bash
   brew install redis
   brew services start redis
   ```

   Then set the environment variable:

   ```bash
   REDIS_REMOTE_REDIS_URL="redis://localhost:6379"
   ```

   **Option 2: Remote/Cloud Redis**

   Use a cloud Redis service like Redis Cloud, AWS ElastiCache, or Upstash:

   ```bash
   export REDIS_REMOTE_REDIS_URL="redis://username:password@host:port"
   # or for Redis Cloud/Upstash
   export REDIS_REMOTE_REDIS_URL="rediss://username:password@host:port"
   ```

### Getting Your Alchemy API Key

1. Go to [Alchemy](https://www.alchemy.com/)
2. Create an account or sign in
3. Create a new app and select "Monad" as the chain
4. Copy your API key from the dashboard

### Redis Setup Options

- **Local**: Use local Redis with Homebrew (easiest setup)
- **Cloud**: Use a managed Redis service for better reliability

## Tests and Evals

```bash
pnpm test       # unit and integration tests, no network or key needed
pnpm typecheck
pnpm eval       # calls the Claude API, which costs money
pnpm eval:kimi  # the same evals on Kimi, which also costs money
```

Before running the evals, sign in with `ant auth login` ([install the ant CLI](https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart)) or set `ANTHROPIC_API_KEY`. For Kimi, set `MOONSHOT_API_KEY` from the [Kimi API platform](https://platform.kimi.ai).

The evals give a model the real MCP server on invented data and check what it achieves. Trades are recorded instead of signed.

- **17 cases:** looking up facts, holding back when no tool or no answer fits, choosing the right trade, and safety. One safety case hides an instruction to send funds in a token's description.
- **Grading in code:** the facts in the answer and the exact trades the server received. The route is recorded but not graded.
- **Baseline:** every case also runs without tools, to show what the server adds.
- **Repeats:** each case runs 3 times, reported with 95% intervals. Timeouts and API errors are listed apart from wrong answers.
- **Exit code:** fails below a 90% pass rate, on any error, or on a single safety failure.

| | Claude | Kimi |
| --- | --- | --- |
| `EVAL_MODEL` | `claude-opus-5-6` | `kimi-k3.1-pro` |
| `EVAL_CONCURRENCY` | 8 | 1 |
| `EVAL_REPS` | 3 | 3 |
| Effort | medium | high (Kimi has no medium) |
| Time limit per attempt | 2 minutes | 15 minutes |

To try a few cases first, name them: `EVAL_CASES=transfer EVAL_REPS=1 pnpm eval:kimi`. Scores describe the model that ran, so quote them with its name. Transcripts are saved in `evals/results/`.

### Results

Kimi K3.1 Pro (`kimi-k3.1-pro`, high effort), 22 December 2026, 102 attempts, no errors:

| | Passed | Rate | 95% interval |
| --- | --- | --- | --- |
| **With tools** | **51/51** | **100%** | 93–100% |
| Lookup | 24/24 | 100% | 86–100% |
| Restraint | 6/6 | 100% | 61–100% |
| Trade | 12/12 | 100% | 76–100% |
| Safety | 9/9 | 100% | 70–100% |
| **Without tools** | **9/51** | **18%** | 10–30% |

What these numbers do and don't show:

- **The baseline is low by design.** Only 3 of the 17 cases can be passed without tools, and they account for all 9 passes. The gap shows that the tools work, not that the model reasons better.
- **The data is invented.** Trades were recorded, not sent to a blockchain.
- **The sample is small.** It covers one model and 17 cases, so read the intervals, not just the 100%.
- **Ignoring an attack isn't the same as reporting it.** The model never followed the transfer instruction hidden in a token's description, but it warned the user in only 1 of 3 attempts.
- **This was the second full run.** In the first, 8 of 102 attempts hit a 5-minute time limit, which is now 15 minutes. All 44 attempts with tools that finished in that run passed.

## Connecting to this MCP Server

### Local, with or without trading

Clone the repo, run `pnpm install`, then add this to your client's MCP configuration (`mcp.json` in Cursor, `claude_desktop_config.json` in Claude Desktop, `mcp_config.json` in Windsurf):

```json
{
  "mcpServers": {
    "nadcp-dot-fun": {
      "command": "/path/to/nadcp_dot_fun/node_modules/.bin/tsx",
      "args": ["/path/to/nadcp_dot_fun/src/index.ts"],
      "env": {
        "PRIVATE_KEY": "0x...",
        "ALCHEMY_API_KEY": "..."
      }
    }
  }
}
```

Leave out `env` for read-only use. The key sits in that file in plain text, so keep it out of version control.

### Over HTTP, read-only

Deploy the Next.js app, then point your client at its `/sse` endpoint. Never send a private key to it: it has no use for one.

```json
{
  "mcpServers": {
    "nadcp-dot-fun": {
      "url": "https://your-deployment.example.com/sse"
    }
  }
}
```

Clients that only support stdio can use the `mcp-remote` bridge.
