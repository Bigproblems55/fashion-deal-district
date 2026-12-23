export function calculateRewardPoints(amount: number) {
  const eligibleAmount = Math.max(0, amount);
  return Math.floor(eligibleAmount / 10) + Math.floor(eligibleAmount / 100);
}

export function calculatePointsDiscount(points: number, orderTotal: number) {
  return Math.min(Math.max(0, Math.floor(points)), Math.max(0, Math.floor(orderTotal)));
}
