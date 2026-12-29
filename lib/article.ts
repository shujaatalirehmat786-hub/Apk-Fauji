import { z } from 'zod'

export const articleWordLimit = 2000
export const articleCharacterLimit = 32000

export function countWords(text: string) {
  return text.match(/[\p{L}\p{M}\p{N}]+(?:['’\-][\p{L}\p{M}\p{N}]+)*/gu)?.length ?? 0
}

export const article = z
  .string()
  .trim()
  .transform((text) => text.replace(/\r\n?/g, '\n'))
  .pipe(z.string().min(10).max(articleCharacterLimit))
  .refine(
    (text) => countWords(text) <= articleWordLimit,
    'Keep the description to 2,000 words or fewer.',
  )
