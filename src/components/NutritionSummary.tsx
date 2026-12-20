import type { NutritionEstimate } from "@/lib/meal-store";

type Props = {
  estimate: NutritionEstimate;
};

const formatGrams = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

export function NutritionSummary({ estimate }: Props) {
  if (
    !Number.isFinite(estimate.caloriesKcal) ||
    !Number.isFinite(estimate.proteinGrams) ||
    !Number.isFinite(estimate.carbsGrams) ||
    !Number.isFinite(estimate.fatGrams) ||
    estimate.caloriesKcal < 0 ||
    estimate.proteinGrams < 0 ||
    estimate.carbsGrams < 0 ||
    estimate.fatGrams < 0
  ) {
    return null;
  }

  const basis = typeof estimate.basis === "string" && estimate.basis.trim() ? estimate.basis : "serving";

  return (
    <div className="mt-2 rounded-xl bg-background/80 px-3 py-2 text-xs text-muted-foreground">
      <p className="font-semibold text-foreground">Approximate nutrition · {basis}</p>
      <p className="mt-1">
        {Math.round(estimate.caloriesKcal)} kcal · Protein {formatGrams(estimate.proteinGrams)}g · Carbs{" "}
        {formatGrams(estimate.carbsGrams)}g · Fat {formatGrams(estimate.fatGrams)}g
      </p>
    </div>
  );
}