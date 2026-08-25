/**
 * Real-time Calorie and Exergaming Workout Metric Calculator
 */

export function calculateCalories(
  squatCount: number,
  jumpCount: number,
  punchCount: number,
  timeSurvivedSeconds: number
): number {
  // Approximate kcal burned:
  // 1 full squat: ~0.35 kcal
  // 1 explosive jump & reach: ~0.50 kcal
  // 1 punch: ~0.15 kcal
  // Active cardio baseline: ~0.08 kcal/second
  const repCalories =
    squatCount * 0.35 + jumpCount * 0.5 + punchCount * 0.15;
  const timeCalories = timeSurvivedSeconds * 0.08;

  return Math.round((repCalories + timeCalories) * 10) / 10;
}
