export function sharedNeighbours(edgesA: readonly number[], edgesB: readonly number[]) {
  const smaller = edgesA.length <= edgesB.length ? edgesA : edgesB;
  const larger = new Set(edgesA.length <= edgesB.length ? edgesB : edgesA);
  return [...new Set(smaller.filter((id) => larger.has(id)))].sort((a, b) => a - b);
}

export function assistanceEligible(seniorApproved: boolean, familyRequired: boolean, familyApproved: boolean) {
  return seniorApproved && (!familyRequired || familyApproved);
}
