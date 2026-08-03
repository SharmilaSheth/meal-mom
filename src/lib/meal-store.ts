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

export const MEALS: { id: MealId; label: string; emoji: string; hint: string }[] = [
  { id: "breakfast", label: "Breakfast", emoji: "🍳", hint: "Idli, dosa, oats" },
  { id: "lunch", label: "Lunch", emoji: "🍱", hint: "Rice, roti, pasta" },
  { id: "snacks", label: "Snacks", emoji: "🍎", hint: "Fruit, sandwich" },
  { id: "dinner", label: "Dinner", emoji: "🍽", hint: "Soup, khichdi" },
];

const STORAGE_KEY = "little-plates-meal-plan-v1";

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

export function useMealPlan() {
  const [plan, setPlan] = useState<MealPlan>(emptyPlan);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setPlan(load());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
  }, [plan, ready]);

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
            recipe: "",
          },
        ],
      },
    }));
  }, []);

  const updateItem = useCallback(
    (meal: MealId, id: string, patch: Partial<Omit<MealItem, "id">>) => {
      setPlan((prev) => ({
        ...prev,
        [meal]: {
          ...prev[meal],
          items: prev[meal].items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
        },
      }));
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

  return { plan, ready, addItem, updateItem, removeItem, setNotes };
}
