import { useCallback, useEffect, useState } from "react";

export type MealId = "breakfast" | "lunch" | "snacks" | "dinner";

export type MealItem = {
  id: string;
  name: string;
  quantity: string;
  recipe: string;
};

export type MealData = {
  items: MealItem[];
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

const STORAGE_KEY = "little-plates-meal-plan-v1";
const RECIPES_KEY = "little-plates-recipe-library-v1";

const emptyPlan = (): MealPlan => ({
  breakfast: { items: [], notes: "" },
  lunch: { items: [], notes: "" },
  snacks: { items: [], notes: "" },
  dinner: { items: [], notes: "" },
});

function load(): MealPlan {
  if (typeof window === "undefined") return emptyPlan();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyPlan();
    const parsed = JSON.parse(raw) as Partial<MealPlan>;
    return { ...emptyPlan(), ...parsed };
  } catch {
    return emptyPlan();
  }
}

function loadRecipes(): RecipeLibrary {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(RECIPES_KEY);
    return raw ? (JSON.parse(raw) as RecipeLibrary) : {};
  } catch {
    return {};
  }
}

export function useMealPlan() {
  const [plan, setPlan] = useState<MealPlan>(emptyPlan);
  const [recipes, setRecipes] = useState<RecipeLibrary>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPlan(load());
    setRecipes(loadRecipes());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
  }, [plan, ready]);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(RECIPES_KEY, JSON.stringify(recipes));
  }, [recipes, ready]);

  const addItem = useCallback((meal: MealId, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setPlan((prev) => ({
      ...prev,
      [meal]: {
        ...prev[meal],
        items: [
          ...prev[meal].items,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: trimmed,
            quantity: "",
            recipe: loadRecipes()[recipeKey(trimmed)] ?? "",
          },
        ],
      },
    }));
  }, []);

  const updateItem = useCallback(
    (meal: MealId, id: string, patch: Partial<Omit<MealItem, "id">>) => {
      setPlan((prev) => {
        const items = prev[meal].items.map((it) => (it.id === id ? { ...it, ...patch } : it));
        if (patch.recipe !== undefined) {
          const item = items.find((it) => it.id === id);
          if (item) {
            const key = recipeKey(item.name);
            const recipe = patch.recipe as string;
            setRecipes((prevRecipes) => ({ ...prevRecipes, [key]: recipe }));
          }
        }
        return { ...prev, [meal]: { ...prev[meal], items } };
      });
    },
    [],
  );

  const addItemWithRecipe = useCallback((meal: MealId, name: string, recipe: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setRecipes((prev) => ({ ...prev, [recipeKey(trimmed)]: recipe }));
    setPlan((prev) => ({
      ...prev,
      [meal]: {
        ...prev[meal],
        items: [
          ...prev[meal].items,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: trimmed,
            quantity: "",
            recipe,
          },
        ],
      },
    }));
  }, []);

  const updateItemUnused = useCallback(
    (meal: MealId, id: string, patch: Partial<Omit<MealItem, "id">>) => {
      setPlan((prev) => {
        const items = prev[meal].items.map((it) => (it.id === id ? { ...it, ...patch } : it));
        if (patch.recipe !== undefined) {
          const item = items.find((it) => it.id === id);
          if (item) {
            const key = recipeKey(item.name);
            const recipe = patch.recipe as string;
            setRecipes((prevRecipes) => ({ ...prevRecipes, [key]: recipe }));
          }
        }
        return { ...prev, [meal]: { ...prev[meal], items } };
      });
    },
    [],
  );

  const removeItem = useCallback((meal: MealId, id: string) => {
    setPlan((prev) => ({
      ...prev,
      [meal]: { ...prev[meal], items: prev[meal].items.filter((it) => it.id !== id) },
    }));
  }, []);

  const setNotes = useCallback((meal: MealId, notes: string) => {
    setPlan((prev) => ({ ...prev, [meal]: { ...prev[meal], notes } }));
  }, []);

  void updateItemUnused;

  return { plan, recipes, ready, addItem, addItemWithRecipe, updateItem, removeItem, setNotes };
}
