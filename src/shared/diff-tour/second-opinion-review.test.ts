import { describe, expect, it } from 'vitest'
import { diffTourEditFileFromContents, diffTourHunksFromEditFile } from './diff-tour-hunks'
import { parseSecondOpinionFindings, secondOpinionFindingOutdated } from './second-opinion-review'

const source = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join('\n')
const hunks = diffTourHunksFromEditFile(
  diffTourEditFileFromContents({
    path: 'src/core.ts',
    changeKind: 'edited',
    originalContent: source,
    modifiedContent: source.replace('line 3', 'line three').replace('line 35', 'line 35!')
  })
)

describe('parseSecondOpinionFindings', () => {
  it('keeps only findings on known hunks, as plain bounded text, most severe first', () => {
    const raw = `Sure! {"findings":[
      {"hunk":"src/core.ts#1","severity":"P3","line":3,"body":"minor"},
      {"hunk":"../../etc/passwd#1","severity":"P1","line":1,"body":"unknown hunk"},
      {"hunk":"src/core.ts#2","severity":"P1","line":3,"body":"bad\\u202e\\u0007 thing"},
      {"hunk":"src/core.ts#2","severity":"SEV0","line":35,"body":"odd severity"},
      {"hunk":"src/core.ts#1","severity":"P2","body":""}
    ]}`
    expect(parseSecondOpinionFindings(raw, hunks)).toEqual([
      // Line 3 is not in the second hunk, so the finding names no line.
      {
        id: 'src/core.ts#2:2',
        hunkId: 'src/core.ts#2',
        path: 'src/core.ts',
        line: null,
        severity: 'P1',
        body: 'bad thing'
      },
      {
        id: 'src/core.ts#1:1',
        hunkId: 'src/core.ts#1',
        path: 'src/core.ts',
        line: 3,
        severity: 'P3',
        body: 'minor'
      },
      {
        id: 'src/core.ts#2:3',
        hunkId: 'src/core.ts#2',
        path: 'src/core.ts',
        line: 35,
        severity: 'P3',
        body: 'odd severity'
      }
    ])
    expect(parseSecondOpinionFindings('no json here', hunks)).toBeNull()
  })

  it('marks a finding outdated only when a later hunk touches its lines', () => {
    const finding = { path: 'src/core.ts', line: 35 }
    expect(secondOpinionFindingOutdated(finding, [hunks[0]!])).toBe(false)
    expect(secondOpinionFindingOutdated(finding, [hunks[1]!])).toBe(true)
    expect(secondOpinionFindingOutdated({ path: 'src/other.ts', line: 35 }, hunks)).toBe(false)
  })
})
