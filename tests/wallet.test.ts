import { describe, expect, it } from 'vitest'
import { loadPrivateKey } from '../src/server/wallet'
import { TEST_KEY } from './helpers'

describe('loadPrivateKey', () => {
  it('returns undefined when no key is set', () => {
    expect(loadPrivateKey({})).toBeUndefined()
    expect(loadPrivateKey({ PRIVATE_KEY: '  ' })).toBeUndefined()
  })

  it('returns a valid key', () => {
    expect(loadPrivateKey({ PRIVATE_KEY: ` ${TEST_KEY} ` })).toBe(TEST_KEY)
  })

  it.each(['abc123secret', '0x1234', `${TEST_KEY}ff`])(
    'rejects a malformed key without repeating it',
    (key) => {
      const load = () => loadPrivateKey({ PRIVATE_KEY: key })

      expect(load).toThrow(/PRIVATE_KEY must be/)
      expect(load).not.toThrow(key)
    },
  )
})
