import { useAppStore } from '@/store'
import { getRelativePathInsideRoot, joinPath } from '@/lib/path'
import { isWindowsAbsolutePathLike } from '../../../../shared/file-access/cross-platform-path'
import { getConnectionId } from '@/lib/workspace/ownership/connection-context'
import { getRuntimeTargetForFileOwner } from '@/lib/files/access/file-owner-runtime-target'
import { readRuntimeFileContent } from '@/runtime/files/reads/runtime-file-read-client'
import { locateDiffTourHunkRange } from '../../../../shared/diff-tour/diff-tour-hunk-location'
import type { DiffTourHunk } from '../../../../shared/diff-tour/diff-tour-types'
import { diffTourHunkCommentRange, type DiffTourCommentRange } from './DiffTourHunkView'

/** The note's lines; a chat edit, which has no positions, is found in the file as it is now. */
export async function resolveDiffTourCommentRange(
  hunk: DiffTourHunk,
  context: { worktreeId: string | null; worktreePath: string | null }
): Promise<DiffTourCommentRange> {
  const known = diffTourHunkCommentRange(hunk)
  const { worktreeId, worktreePath } = context
  if (hunk.lineNumbersKnown || !worktreeId || !worktreePath) {
    return known
  }
  const absolute = hunk.path.startsWith('/') || isWindowsAbsolutePathLike(hunk.path)
  const relativePath = absolute ? getRelativePathInsideRoot(hunk.path, worktreePath) : hunk.path
  if (!relativePath) {
    return known
  }
  const target = getRuntimeTargetForFileOwner(useAppStore.getState(), worktreeId, undefined)
  if (!target) {
    return known
  }
  try {
    const file = await readRuntimeFileContent({
      target,
      filePath: joinPath(worktreePath, relativePath),
      relativePath,
      worktreeId,
      connectionId: getConnectionId(worktreeId) ?? undefined
    })
    return (!file.isBinary && locateDiffTourHunkRange(hunk, file.content)) || known
  } catch {
    // A file moved or deleted since the turn still takes the note, as a whole-file one.
    return known
  }
}
