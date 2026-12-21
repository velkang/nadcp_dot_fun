import { BaseError } from 'viem'

const URL_PATTERN = /\b[a-z][a-z0-9+.-]*:\/\/\S+/gi

/**
 * Describes an error for a model or a log. viem's full message includes the RPC
 * URL, which contains an API key, so only its short message is used.
 */
export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return 'Unknown error'
  const message = error instanceof BaseError ? error.shortMessage : error.message
  return message.replace(URL_PATTERN, '[url]')
}
