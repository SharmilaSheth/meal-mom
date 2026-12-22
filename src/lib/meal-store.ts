import { useCallback, useEffect, useState } from "react";

export type MealId = "breakfast" | "lunch" | "snacks" | "dinner";

export type NutritionEstimate = {
  caloriesKcal: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
  basis: string;
};

export type PantryItem = {
  id: string;
  name: string;
  quantity: string;
  nutrition?: NutritionEstimate;
};

export type Dish = {
  id: string;
  name: string;
  usesItems?: string[];
  recipe: string;
  nutrition?: NutritionEstimate;
};

export type MealData = {
  dishes: Dish[];
  notes: string;
};

export type MealPlan = Record<MealId, MealData>;

export type RecipeLibrary = Record<string, string>;

export const recipeKey = (name: string) => name.trim().toLowerCase();

export const MEALS: { id: MealId; label: string; emoji: string; hint: string }[] = [
  { id: "breakfast", label: "Breakfast", emoji: "🍳", hint: "Idli, dosa, oats" },
  { id: "lunch", label: "Lunch", emoji: "🍱", hint: "Rice, roti, pasta" },
  { id: "snacks", label: "Snacks", emoji: "🍎", hint: "Fruit, sandwich" },
  { id: "dinner", label: "Dinner", emoji: "🍽", hint: "Soup, khichdi" },
];

const PANTRY_KEY = "little-plates-pantry-v1";
const PLAN_KEY = "little-plates-plan-v1";
const RECIPES_KEY = "little-plates-recipe-library-v1";
const SUGGESTIONS_KEY = "little-plates-suggested-plan-v1";
const OLD_PLAN_KEY = "little-plates-meal-plan-v1";

const emptyPlan = (): MealPlan => ({
  breakfast: { dishes: [], notes: "" },
  lunch: { dishes: [], notes: "" },
  snacks: { dishes: [], notes: "" },
  dinner: { dishes: [], notes: "" },
});

type OldMealData = {
  items?: { name?: string; recipe?: string; quantity?: string }[];
  notes?: string;
};

function readJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function loadPantry(): PantryItem[] {
  const stored = readJson<PantryItem[]>(PANTRY_KEY);
  if (stored) return stored;

  // One-time migration: previous version stored ingredients inside each meal.
  const old = readJson<Partial<MealPlan>>(OLD_PLAN_KEY);
  if (!old) return [];
  const names: { name: string; quantity: string }[] = [];
  for (const meal of Object.values(old)) {
    for (const item of (meal as OldMealData)?.items ?? []) {
      const name = item?.name?.trim();
      if (name && !names.some((n) => n.name.toLowerCase() === name.toLowerCase()))
        names.push({ name, quantity: item?.quantity?.trim() ?? "" });
    }
  }
  return names.map((entry) => ({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    ...entry,
  }));
}

function loadPlan(): MealPlan {
  const stored = readJson<Partial<MealPlan>>(PLAN_KEY);
  if (stored) return { ...emptyPlan(), ...stored };

  // One-time migration: items with a typed recipe become saved dishes in that meal.
  const old = readJson<Partial<MealPlan>>(OLD_PLAN_KEY);
  const plan = emptyPlan();
  if (!old) return plan;
  for (const meal of MEAL_KEYS) {
    const data = (old[meal] ?? {}) as OldMealData;
    const dishes = ((data.items ?? []) as { name?: string; recipe?: string }[])
      .filter((it) => (it.recipe ?? "").trim())
      .map((it) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: (it.name ?? "").trim(),
        usesItems: [],
        recipe: it.recipe ?? "",
      }))
      .filter((d) => d.name);
    plan[meal] = { dishes, notes: data.notes ?? "" };
  }
  return plan;
}

function loadRecipes(): RecipeLibrary {
  return readJson<RecipeLibrary>(RECIPES_KEY) ?? {};
}

function sanitizeSuggestions(raw: SuggestedPlan | null): SuggestedPlan {
  if (!raw) return {};
  const clean: SuggestedPlan = {};
  for (const meal of MEAL_KEYS) {
    const list = raw[meal];
    if (!Array.isArray(list)) continue;
    clean[meal] = list
      .filter((d) => d && typeof d.name === "string" && typeof d.recipe === "string")
      .map((d) => {
        const nutrition = sanitizeNutrition(d.nutrition);
        return {
          name: d.name,
          recipe: d.recipe,
          usesItems: Array.isArray(d.usesItems) ? d.usesItems : [],
          ...(nutrition ? { nutrition } : {}),
        };
      });
  }
  return clean;
}

function sanitizeNutrition(value: unknown): NutritionEstimate | null {
  if (!value || typeof value !== "object") return null;
  const estimate = value as Partial<NutritionEstimate>;
  if (
    typeof estimate.caloriesKcal !== "number" ||
    !Number.isFinite(estimate.caloriesKcal) ||
    estimate.caloriesKcal < 0 ||
    typeof estimate.proteinGrams !== "number" ||
    !Number.isFinite(estimate.proteinGrams) ||
    estimate.proteinGrams < 0 ||
    typeof estimate.carbsGrams !== "number" ||
    !Number.isFinite(estimate.carbsGrams) ||
    estimate.carbsGrams < 0 ||
    typeof estimate.fatGrams !== "number" ||
    !Number.isFinite(estimate.fatGrams) ||
    estimate.fatGrams < 0 ||
    typeof estimate.basis !== "string"
  ) {
    return null;
  }
  return {
    caloriesKcal: estimate.caloriesKcal,
    proteinGrams: estimate.proteinGrams,
    carbsGrams: estimate.carbsGrams,
    fatGrams: estimate.fatGrams,
    basis: estimate.basis,
  };
}

export type SuggestedPlan = Partial<Record<MealId, DishSuggestion[]>>;

export type DishSuggestion = {
  name: string;
  usesItems: string[];
  recipe: string;
  nutrition?: NutritionEstimate;
};

const MEAL_KEYS = ["breakfast", "lunch", "snacks", "dinner"] as const;

export function useMealPlan() {
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [plan, setPlan] = useState<MealPlan>(emptyPlan);
  const [recipes, setRecipes] = useState<RecipeLibrary>({});
  const [suggested, setSuggested] = useState<SuggestedPlan>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPantry(loadPantry());
    setPlan(loadPlan());
    setRecipes(loadRecipes());
    setSuggested(sanitizeSuggestions(readJson<SuggestedPlan>(SUGGESTIONS_KEY)));
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) window.localStorage.setItem(PANTRY_KEY, JSON.stringify(pantry));
  }, [pantry, ready]);

  useEffect(() => {
    if (ready) window.localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
  }, [plan, ready]);

  useEffect(() => {
    if (ready) window.localStorage.setItem(RECIPES_KEY, JSON.stringify(recipes));
  }, [recipes, ready]);

  useEffect(() => {
    if (ready) window.localStorage.setItem(SUGGESTIONS_KEY, JSON.stringify(suggested));
  }, [suggested, ready]);

  const addPantryItem = useCallback((name: string, quantity: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const qty = quantity.trim();
    setPantry((prev) =>
      prev.some((it) => it.name.toLowerCase() === trimmed.toLowerCase())
        ? prev
        : [
            ...prev,
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
              name: trimmed,
              quantity: qty,
            },
          ],
    );
  }, []);

  const removePantryItem = useCallback((id: string) => {
    setPantry((prev) => prev.filter((it) => it.id !== id));
  }, []);

  const saveSuggestion = useCallback((meal: MealId, suggestion: DishSuggestion) => {
    const name = suggestion.name.trim();
    if (!name) return;
    setRecipes((prev) => ({ ...prev, [recipeKey(name)]: suggestion.recipe }));
    setPlan((prev) => ({
      ...prev,
      [meal]: {
        ...prev[meal],
        dishes: prev[meal].dishes.some((d) => d.name.toLowerCase() === name.toLowerCase())
          ? prev[meal].dishes
          : [
              ...prev[meal].dishes,
              {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                name,
                usesItems: suggestion.usesItems,
                recipe: suggestion.recipe,
                ...(suggestion.nutrition ? { nutrition: suggestion.nutrition } : {}),
              },
            ],
      },
    }));
  }, []);

  const removeDish = useCallback((meal: MealId, id: string) => {
    setPlan((prev) => ({
      ...prev,
      [meal]: { ...prev[meal], dishes: prev[meal].dishes.filter((d) => d.id !== id) },
    }));
  }, []);

  const updateDishRecipe = useCallback((meal: MealId, id: string, recipe: string) => {
    setPlan((prev) => {
      const dishes = prev[meal].dishes.map((d) => {
        if (d.id !== id) return d;
        const updated = { ...d, recipe };
        delete updated.nutrition;
        return updated;
      });
      const dish = dishes.find((d) => d.id === id);
      if (dish) {
        const key = recipeKey(dish.name);
        setRecipes((prevRecipes) => ({ ...prevRecipes, [key]: recipe }));
      }
      return { ...prev, [meal]: { ...prev[meal], dishes } };
    });
  }, []);

  const setNotes = useCallback((meal: MealId, notes: string) => {
    setPlan((prev) => ({ ...prev, [meal]: { ...prev[meal], notes } }));
  }, []);

  const setPantryNutrition = useCallback((nutrition: Record<string, NutritionEstimate>) => {
    setPantry((prev) =>
      prev.map((item) => {
        const estimate = nutrition[recipeKey(item.name)];
        return estimate ? { ...item, nutrition: estimate } : item;
      }),
    );
  }, []);

  const clearSuggested = useCallback(() => setSuggested({}), []);

  return {
    pantry,
    plan,
    recipes,
    suggested,
    ready,
    addPantryItem,
    removePantryItem,
    saveSuggestion,
    removeDish,
    updateDishRecipe,
    setNotes,
    setPantryNutrition,
    setSuggested,
    clearSuggested,
  };
}
