import { isAddress } from 'viem'
import { z } from 'zod'

/** An address input. Anything else could change the path of an API request. */
export const addressSchema = z
  .string()
  .refine((value) => isAddress(value, { strict: false }), {
    message: 'Must be a 0x address with 40 hexadecimal characters',
  })
