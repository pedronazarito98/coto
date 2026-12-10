import { describe, expect, it } from 'vitest'
import { diffTourEditFileFromContents, diffTourHunksFromEditFile } from './diff-tour-hunks'
import { parseDiffTourPlan } from './diff-tour-plan'

const source = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join('\n')
const edited = source.replace('line 3', 'line three').replace('line 35', 'line thirty-five')

const hunks = [
  ...diffTourHunksFromEditFile(
    diffTourEditFileFromContents({
      path: 'src/core.ts',
      changeKind: 'edited',
      originalContent: source,
      modifiedContent: edited
    })
  ),
  ...diffTourHunksFromEditFile(
    diffTourEditFileFromContents({
      path: 'src/core.test.ts',
      changeKind: 'added',
      originalContent: '',
      modifiedContent: 'it()'
    })
  ),
  ...diffTourHunksFromEditFile(
    diffTourEditFileFromContents({
      path: 'pnpm-lock.yaml',
      changeKind: 'edited',
      originalContent: 'a: 1',
      modifiedContent: 'a: 2'
    })
  )
]

describe('parseDiffTourPlan', () => {
  it('places every hunk exactly once, whatever the agent answered', () => {
    expect(hunks.map((hunk) => hunk.id)).toEqual([
      'src/core.ts#1',
      'src/core.ts#2',
      'src/core.test.ts#1',
      'pnpm-lock.yaml#1'
    ])
    // Noise first, a duplicate, an unknown id, and two hunks left out entirely.
    const raw = `Sure! \`\`\`json
{"steps":[
  {"kind":"noise","title":"Lockfile","explanation":"Skip.","hunks":["pnpm-lock.yaml#1"]},
  {"kind":"core","title":"Core","explanation":"Start here.","hunks":["src/core.ts#2","src/core.ts#2","nope#9"]}
]}
\`\`\``
    const plan = parseDiffTourPlan(raw, hunks, 'Claude')
    expect(plan?.origin).toBe('agent')
    const placed = plan!.steps.flatMap((step) => step.hunkIds)
    expect([...placed].sort()).toEqual(hunks.map((hunk) => hunk.id).sort())
    expect(plan!.steps.map((step) => [step.kind, step.hunkIds])).toEqual([
      ['core', ['src/core.ts#2', 'src/core.ts#1']],
      ['tests', ['src/core.test.ts#1']],
      ['noise', ['pnpm-lock.yaml#1']]
    ])
  })

  it('returns null for an answer without usable steps', () => {
    expect(parseDiffTourPlan('I cannot help with that.', hunks)).toBeNull()
    expect(parseDiffTourPlan('{"steps":[{"hunks":["nope#1"]}]}', hunks)).toBeNull()
  })
})
