import { useState } from "react";
import { ChefHat, ChevronDown, NotebookPen, Plus, Trash2 } from "lucide-react";
import notepad from "@/assets/notepad.jpg";
import { Button } from "@/components/ui/button";
import { NutritionSummary } from "@/components/NutritionSummary";
import { Textarea } from "@/components/ui/textarea";
import type { DishSuggestion, MealData } from "@/lib/meal-store";

type Props = {
  meal: { id: string; label: string; emoji: string; hint: string };
  data: MealData;
  suggestions: DishSuggestion[];
  open: boolean;
  onToggle: () => void;
  onSaveSuggestion: (s: DishSuggestion) => void;
  onRemoveDish: (id: string) => void;
  onUpdateDishRecipe: (id: string, recipe: string) => void;
  onNotesChange: (notes: string) => void;
};

export function MealSection({
  meal,
  data,
  suggestions,
  open,
  onToggle,
  onSaveSuggestion,
  onRemoveDish,
  onUpdateDishRecipe,
  onNotesChange,
}: Props) {
  const [recipeOpen, setRecipeOpen] = useState<string | null>(null);

  const summary =
    suggestions.length > 0
      ? `${suggestions.length} idea${suggestions.length > 1 ? "s" : ""} from your ingredients`
      : data.dishes.length > 0
        ? `${data.dishes.length} dish${data.dishes.length > 1 ? "es" : ""} saved`
        : meal.hint;

  return (
    <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-card">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-secondary/60 sm:px-6"
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-warm text-xl">
            {meal.emoji}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-display text-lg font-semibold">{meal.label}</span>
            <span className="block truncate text-xs text-muted-foreground">{summary}</span>
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-secondary px-3 py-1.5 text-xs font-semibold text-secondary-foreground">
          View
          <ChevronDown
            className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </span>
      </button>

      {open && (
        <div className="space-y-5 border-t border-border px-4 pb-6 pt-5 sm:px-6">
          {suggestions.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Ideas from your ingredients
              </h3>
              <ul className="space-y-3">
                {suggestions.map((s) => (
                  <li
                    key={s.name}
                    className="rounded-2xl border border-primary/30 bg-primary/5 p-4"
                  >
                    <p className="font-display text-base font-semibold">{s.name}</p>
                    {(s.usesItems ?? []).length > 0 && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Uses: {(s.usesItems ?? []).join(", ")}
                      </p>
                    )}
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{s.recipe}</p>
                    {s.nutrition && <NutritionSummary estimate={s.nutrition} />}
                    <Button
                      variant="ghost"
                      className="mt-2 rounded-xl px-2"
                      onClick={() => onSaveSuggestion(s)}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" /> Save this dish
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {suggestions.length === 0 && data.dishes.length === 0 && (
            <p className="rounded-2xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
              Add ingredients in the box above, then tap “Plan today’s meals” to get{" "}
              {meal.label.toLowerCase()} ideas.
            </p>
          )}

          {data.dishes.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Saved dishes
              </h3>
              <ul className="space-y-3">
                {data.dishes.map((dish) => (
                  <li key={dish.id} className="rounded-2xl bg-muted/50 p-4">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                      <p className="min-w-0 truncate font-display text-base font-semibold">
                        {dish.name}
                      </p>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="shrink-0 rounded-full"
                        aria-label={`Remove ${dish.name}`}
                        onClick={() => onRemoveDish(dish.id)}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{dish.recipe}</p>
                    {dish.nutrition && <NutritionSummary estimate={dish.nutrition} />}
                    <Button
                      variant="secondary"
                      className="mt-3 rounded-xl"
                      onClick={() => setRecipeOpen(recipeOpen === dish.id ? null : dish.id)}
                    >
                      <NotebookPen className="h-4 w-4" aria-hidden="true" /> Edit Recipe
                    </Button>
                    {recipeOpen === dish.id && (
                      <Textarea
                        value={dish.recipe}
                        onChange={(e) => onUpdateDishRecipe(dish.id, e.target.value)}
                        placeholder={"Ingredients\n• Bread\n• Butter\n\nSteps\n1. Apply butter."}
                        rows={6}
                        className="mt-3 rounded-2xl bg-background"
                      />
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              <ChefHat className="mr-1 inline h-4 w-4" aria-hidden="true" /> Recipe Notes
            </h3>
            <div className="relative overflow-hidden rounded-2xl shadow-soft">
              <img
                src={notepad}
                alt=""
                loading="lazy"
                width={1024}
                height={1280}
                className="absolute inset-0 h-full w-full object-cover"
              />
              <Textarea
                value={data.notes}
                onChange={(e) => onNotesChange(e.target.value)}
                aria-label={`${meal.label} recipe notes`}
                placeholder={
                  "Ingredients\n------------\n• Bread\n• Butter\n• Cheese\n\nSteps\n---------\n1. Apply butter.\n2. Add cheese.\n3. Toast for 5 minutes."
                }
                rows={10}
                className="relative resize-none border-0 bg-transparent p-5 font-body text-base leading-8 text-foreground shadow-none focus-visible:ring-0"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
