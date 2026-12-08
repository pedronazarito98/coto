import * as z from 'zod'
import { lazyZodSchema } from '../../schema/lazy-zod-schema'

export const TopLevelViewSchema = lazyZodSchema(() =>
  z
    .enum([
      'terminal',
      'settings',
      'tasks',
      'activity',
      'automations',
      'space',
      'skills',
      'plugins',
      'home',
      'pull-requests',
      'agent-map',
      'project-branches',
      // Bot templates was a view before it became a dialog; an older peer can still send it.
      'botTemplates',
      'artifacts',
      'mobile'
    ])
    .transform((view) => (view === 'botTemplates' ? 'terminal' : view))
)
