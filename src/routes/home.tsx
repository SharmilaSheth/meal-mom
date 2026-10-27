import { createFileRoute } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import logo from "@/assets/logo.png";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MealSection } from "@/components/MealSection";
import { MEALS, useMealPlan, type MealId } from "@/lib/meal-store";
import { planMeals, type DishSuggestion } from "@/lib/suggestions.functions";

export const Route = createFileRoute("/home")({
  head: () => ({
    meta: [
      { title: "Today's Meals — MOM'S SECRET" },
      {
        name: "description",
        content:
          "Add the ingredients you have at home, then get kid-friendly breakfast, lunch, snack and dinner ideas with recipes.",
      },
      { property: "og:title", content: "Today's Meals — MOM'S SECRET" },
      {
        property: "og:description",
        content: "Enter your ingredients once and get meal ideas for the whole day.",
      },
    ],
  }),
  component: Home,
});

function Home() {
  const {
    pantry,
    plan,
    suggested,
    addPantryItem,
    removePantryItem,
    saveSuggestion,
    removeDish,
    updateDishRecipe,
    setNotes,
    setSuggested,
  } = useMealPlan();
  const [openMeal, setOpenMeal] = useState<MealId | null>("breakfast");
  const [nameDraft, setNameDraft] = useState("");
  const [qtyDraft, setQtyDraft] = useState("");
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const getPlan = useServerFn(planMeals);

  const addItem = () => {
    addPantryItem(nameDraft, qtyDraft);
    setNameDraft("");
    setQtyDraft("");
    nameInputRef.current?.focus();
  };

  const askAi = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getPlan({
        data: {
          items: pantry.map((it) => ({ name: it.name, quantity: it.quantity ?? "" })),
        },
      });
      setSuggested(result.plan);
      setError(result.error ?? null);
    } catch {
      setError("Something went wrong while planning your meals.");
    } finally {
      setLoading(false);
    }
  };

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
            Add what's in your kitchen, then see what to cook.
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

      <section className="mt-7 rounded-3xl border border-border bg-card p-4 shadow-card sm:p-5">
        <h2 className="font-display text-lg font-semibold">My Ingredients</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Add each item with its quantity — press Enter after each one.
        </p>
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_130px] gap-2">
          <Input
            ref={nameInputRef}
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addItem();
              }
            }}
            placeholder="e.g. eggs, bread, tomato"
            aria-label="New ingredient"
            className="rounded-2xl bg-background"
          />
          <Input
            value={qtyDraft}
            onChange={(e) => setQtyDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addItem();
              }
            }}
            placeholder="Qty"
            aria-label="Ingredient quantity"
            className="rounded-2xl bg-background"
          />
        </div>

        {pantry.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {pantry.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-1 rounded-full bg-secondary py-1.5 pl-3 pr-1.5 text-sm font-semibold text-secondary-foreground"
              >
                {item.quantity ? `${item.name} · ${item.quantity}` : item.name}
                <button
                  type="button"
                  aria-label={`Remove ${item.name}`}
                  onClick={() => removePantryItem(item.id)}
                  className="grid h-5 w-5 place-items-center rounded-full transition-colors hover:bg-secondary-foreground/10"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <Button
          onClick={askAi}
          disabled={loading || pantry.length === 0}
          className="mt-4 w-full rounded-2xl"
          size="lg"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          )}
          {loading ? "Planning your meals…" : "Plan today's meals"}
        </Button>

        {pantry.length === 0 && (
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Add at least one ingredient to get ideas.
          </p>
        )}

        {error && (
          <p className="mt-3 rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}
      </section>

      <div className="mt-6 space-y-4">
        {MEALS.map((meal) => (
          <MealSection
            key={meal.id}
            meal={meal}
            data={plan[meal.id]}
            suggestions={(suggested[meal.id] ?? []) as DishSuggestion[]}
            open={openMeal === meal.id}
            onToggle={() => setOpenMeal(openMeal === meal.id ? null : meal.id)}
            onSaveSuggestion={(s) => saveSuggestion(meal.id, s)}
            onRemoveDish={(id) => removeDish(meal.id, id)}
            onUpdateDishRecipe={(id, recipe) => updateDishRecipe(meal.id, id, recipe)}
            onNotesChange={(notes) => setNotes(meal.id, notes)}
          />
        ))}
      </div>
    </main>
  );
}
