import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import logo from "@/assets/logo.png";
import { MealSection } from "@/components/MealSection";
import { MEALS, useMealPlan, type MealId } from "@/lib/meal-store";

export const Route = createFileRoute("/home")({
  head: () => ({
    meta: [
      { title: "Today's Meals — MOM'S SECRET" },
      {
        name: "description",
        content:
          "Tap breakfast, lunch, snacks or dinner to add food items, quantities and recipe notes for your kids — all on one page.",
      },
      { property: "og:title", content: "Today's Meals — MOM'S SECRET" },
      {
        property: "og:description",
        content: "Add food items, quantities and recipe notes for every meal on one page.",
      },
    ],
  }),
  component: Home,
});

function Home() {
  const { plan, addItem, addItemWithRecipe, updateItem, removeItem, setNotes } = useMealPlan();
  const [openMeal, setOpenMeal] = useState<MealId | null>("breakfast");

  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 pb-16 pt-8 sm:px-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            MOM'S SECRET
          </p>
          <h1 className="mt-1 truncate font-display text-3xl font-bold tracking-tight">
            Today's Meals
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pick a meal to see items, quantities and recipes.
          </p>
        </div>
        <img
          src={logo}
          alt="MOM'S SECRET logo"
          loading="lazy"
          width={816}
          height={816}
          className="h-14 w-14 shrink-0 sm:h-16 sm:w-16"
        />
      </header>

      <div className="mt-7 space-y-4">
        {MEALS.map((meal) => (
          <MealSection
            key={meal.id}
            meal={meal}
            data={plan[meal.id]}
            open={openMeal === meal.id}
            onToggle={() => setOpenMeal(openMeal === meal.id ? null : meal.id)}
            onAddItem={(name) => addItem(meal.id, name)}
            onAddSuggestion={(name, recipe) => addItemWithRecipe(meal.id, name, recipe)}
            onUpdateItem={(id, patch) => updateItem(meal.id, id, patch)}
            onRemoveItem={(id) => removeItem(meal.id, id)}
            onNotesChange={(notes) => setNotes(meal.id, notes)}
          />
        ))}
      </div>
    </main>
  );
}
