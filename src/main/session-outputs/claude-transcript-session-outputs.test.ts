import { describe, expect, it } from 'vitest'
import { collectClaudeTranscriptOutputs } from './claude-transcript-session-outputs'

const line = (entry: Record<string, unknown>): string => JSON.stringify(entry)
const assistant = (content: Record<string, unknown>[]): string =>
  line({
    type: 'assistant',
    sessionId: 's1',
    cwd: '/repo',
    timestamp: '2026-12-01T00:00:00Z',
    message: { content }
  })
const user = (content: Record<string, unknown>[]): string =>
  line({ type: 'user', sessionId: 's1', timestamp: '2026-12-01T00:00:01Z', message: { content } })

describe('collectClaudeTranscriptOutputs', () => {
  it('keeps written files and published artifacts, not artifact links merely mentioned', () => {
    const { items, sessionTitle } = collectClaudeTranscriptOutputs(
      [
        line({ type: 'custom-title', customTitle: 'Report work' }),
        assistant([
          { type: 'tool_use', id: 'w1', name: 'Write', input: { file_path: '/repo/notes.md' } },
          { type: 'tool_use', id: 'w2', name: 'Write', input: { file_path: '/repo/app.ts' } },
          { type: 'tool_use', id: 'q1', name: 'Artifact', input: { action: 'quickstart' } },
          {
            type: 'tool_use',
            id: 'p1',
            name: 'Artifact',
            input: { file_path: '/repo/report.html', type_url: 'https://claude.ai/artifact/TYPE1' }
          }
        ]),
        user([
          {
            type: 'tool_result',
            tool_use_id: 'q1',
            content: 'use https://claude.ai/artifact/TYPE1'
          },
          {
            type: 'tool_result',
            tool_use_id: 'p1',
            content: [
              {
                type: 'text',
                text: 'Published https://claude.ai/artifact/NEW1 from https://claude.ai/artifact/TYPE1'
              }
            ]
          }
        ])
      ],
      'fallback',
      0
    )

    expect(sessionTitle).toBe('Report work')
    expect(items.map((item) => [item.kind, item.id, item.sessionId, item.cwd])).toEqual([
      ['markdown', '/repo/notes.md', 's1', '/repo'],
      ['claude-artifact', 'https://claude.ai/artifact/NEW1', 's1', '/repo']
    ])
  })
})
