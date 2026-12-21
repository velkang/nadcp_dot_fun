const PRIVATE_KEY_PATTERN = /^0x[0-9a-fA-F]{64}$/

/**
 * Reads the signing key from the server's environment.
 * The key is never part of an error message, so it cannot reach a log or a model.
 * @returns The key, or undefined when no wallet is configured
 */
export function loadPrivateKey(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  const privateKey = env.PRIVATE_KEY?.trim()
  if (!privateKey) return undefined

  if (!PRIVATE_KEY_PATTERN.test(privateKey)) {
    throw new Error(
      'PRIVATE_KEY must be 0x followed by 64 hexadecimal characters',
    )
  }
  return privateKey
}
