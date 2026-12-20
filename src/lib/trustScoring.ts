type TrustScoreInput = {
  mutualContacts: number;
  completedCheckIns: number;
  reports: number;
};

export function calculateConceptTrustScore(input: TrustScoreInput) {
  const contactScore = Math.min(input.mutualContacts * 6, 42);
  const checkInScore = Math.min(input.completedCheckIns * 4, 40);
  const reportPenalty = Math.min(input.reports * 12, 36);

  return Math.max(0, Math.min(100, 30 + contactScore + checkInScore - reportPenalty));
}
