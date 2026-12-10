import type {
  DiffTourGenerationRequest,
  DiffTourGenerationResult
} from '../../../shared/diff-tour/diff-tour-types'
import type {
  SecondOpinionGenerationRequest,
  SecondOpinionGenerationResult
} from '../../../shared/diff-tour/second-opinion-types'

export type DiffTourApi = {
  generatePlan: (request: DiffTourGenerationRequest) => Promise<DiffTourGenerationResult>
  reviewSecondOpinion: (
    request: SecondOpinionGenerationRequest
  ) => Promise<SecondOpinionGenerationResult>
  cancel: (requestId: string) => Promise<void>
}
