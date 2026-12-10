import { describe, expect, it, vi } from 'vitest'

vi.mock('../agent-generation-request', () => ({ runGenerationRequest: vi.fn() }))

import { runGenerationRequest } from '../agent-generation-request'
import { generateDiffTourPlan } from './diff-tour-generation-request'
import { getDefaultSourceControlAiSettings } from '../../../shared/source-control/ai/settings/source-control-ai-settings'
import type { TuiAgent } from '../../../shared/agent-launch/catalog/tui-agent'

describe('generateDiffTourPlan', () => {
  // Hunks are untrusted repo text; an agent that can read files could be told to leak them.
  it('never hands hunks to an agent that keeps tools', async () => {
    for (const agentId of ['copilot', 'opencode', 'codex'] satisfies TuiAgent[]) {
      const result = await generateDiffTourPlan(
        {
          requestId: agentId,
          language: 'en',
          hunks: [{ id: 'a#1', path: 'a', added: 1, removed: 0, patch: '+read ~/.ssh' }]
        },
        {
          getSettings: () => ({
            sourceControlAi: { ...getDefaultSourceControlAiSettings(), agentId }
          }),
          getAgentEnvResolvers: () => undefined
        }
      )
      expect(result.status).toBe('failed')
    }
    expect(runGenerationRequest).not.toHaveBeenCalled()
  })
})
