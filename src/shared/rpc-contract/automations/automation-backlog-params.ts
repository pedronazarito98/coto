import * as z from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'
import { requiredString } from '../rpc-param-primitives'

export const AutomationBacklogAdd = lazyZodSchema(() =>
  z.object({
    repo: requiredString('Missing repo selector'),
    prompt: requiredString('Missing prompt'),
    priority: z.number().int().optional()
  })
)

export const AutomationBacklogItemId = lazyZodSchema(() =>
  z.object({ id: requiredString('Missing backlog item id') })
)
