import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  buildTriagePlaybook,
  TRIAGE_PLAYBOOK_FILE_NAMES,
  type TriagePlaybookInput
} from '../../shared/triage/triage-playbook'

export const TRIAGE_FOLDER_NAME = 'triage'

/** Electron-free so the CLI can prepare the same folder when the app will not start. */
export async function prepareTriageFolder(
  input: Omit<TriagePlaybookInput, 'triageFolderPath'> & { parentPath: string }
): Promise<string> {
  const { parentPath, ...playbookInput } = input
  const triageFolderPath = join(parentPath, TRIAGE_FOLDER_NAME)
  await mkdir(triageFolderPath, { recursive: true })
  // Rewritten each time so the version and paths match the build that opened it.
  const playbook = buildTriagePlaybook({ ...playbookInput, triageFolderPath })
  await Promise.all(
    TRIAGE_PLAYBOOK_FILE_NAMES.map((name) => writeFile(join(triageFolderPath, name), playbook))
  )
  return triageFolderPath
}
