export const FEATURE_INTERACTION_USAGE_BUCKETS = [
  'count_1',
  'count_2',
  'count_3_4',
  'count_5_9',
  'count_10_19',
  'count_20_49',
  'count_50_99',
  'count_100_199',
  'count_200_499',
  'count_500_999',
  'count_1000_plus'
] as const
export type FeatureInteractionUsageBucket = (typeof FEATURE_INTERACTION_USAGE_BUCKETS)[number]

export function isFeatureInteractionUsageBucket(
  value: unknown
): value is FeatureInteractionUsageBucket {
  return (
    typeof value === 'string' &&
    FEATURE_INTERACTION_USAGE_BUCKETS.includes(value as FeatureInteractionUsageBucket)
  )
}
