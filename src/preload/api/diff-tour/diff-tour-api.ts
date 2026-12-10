import type {
  DiffTourGenerationRequest,
  DiffTourGenerationResult
} from '../../../shared/diff-tour/diff-tour-types'

export type DiffTourApi = {
  generatePlan: (request: DiffTourGenerationRequest) => Promise<DiffTourGenerationResult>
  cancel: (requestId: string) => Promise<void>
}
