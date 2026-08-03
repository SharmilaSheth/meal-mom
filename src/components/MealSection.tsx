import { useState } from "react";
import { ChevronDown, Plus, Trash2, NotebookPen, Sparkles, Loader2 } from "lucide-react";
import notepad from "@/assets/notepad.jpg";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useServerFn } from "@tanstack/react-start";
import { suggestDishes, type DishSuggestion } from "@/lib/suggestions.functions";
import type { MealId, MealData } from "@/lib/meal-store";

type Props = {
  meal: { id: MealId; label: string; emoji: string; hint: string };
  data: MealData;
  open: boolean;
  onToggle: () => void;
  onAddItem: (name: string) => void;
  onAddSuggestion: (name: string, recipe: string) => void;
  onUpdateItem: (id: string, patch: { name?: string; quantity?: string; recipe?: string }) => void;
  onRemoveItem: (id: string) => void;
  onNotesChange: (notes: string) => void;
};

export function MealSection({
  meal,
  data,
  open,
  onToggle,
  onAddItem,
  onAddSuggestion,
  onUpdateItem,
  onRemoveItem,
  onNotesChange,
}: Props) {
  const [draft, setDraft] = useState("");
  const [recipeOpen, setRecipeOpen] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<DishSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const getSuggestions = useServerFn(suggestDishes);

  const submit = () => {
    onAddItem(draft);
    setDraft("");
  };

  const askAi = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getSuggestions({
        data: { meal: meal.label, items: data.items.map((it) => it.name) },
      });
      setSuggestions(result.suggestions);
      setError(result.error ?? (result.suggestions.length === 0 ? "No dishes found for these items." : null));
    } catch {
      setError("Something went wrong while asking for ideas.");
    } finally {
      setLoading(false);
    }
  };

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
            <span className="block truncate text-xs text-muted-foreground">
              {data.items.length > 0 ? `${data.items.length} item(s) planned` : meal.hint}
            </span>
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
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              placeholder="Add an ingredient you have at home"
              aria-label={`New ${meal.label} item`}
              className="rounded-2xl bg-background"
            />
            <Button onClick={submit} className="shrink-0 rounded-2xl">
              <Plus className="h-4 w-4" aria-hidden="true" /> Add Item
            </Button>
          </div>

          {data.items.length === 0 ? (
            <p className="rounded-2xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
              No ingredients yet — add what you have at home, then ask for dish ideas.
            </p>
          ) : (
            <ul className="space-y-3">
              {data.items.map((item) => (
                <li key={item.id} className="rounded-2xl bg-muted/50 p-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <p className="min-w-0 truncate font-semibold">{item.name}</p>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="shrink-0 rounded-full"
                      aria-label={`Remove ${item.name}`}
                      onClick={() => onRemoveItem(item.id)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>

                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <label className="flex min-w-0 flex-1 items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Quantity
                      <Input
                        value={item.quantity}
                        onChange={(e) => onUpdateItem(item.id, { quantity: e.target.value })}
                        placeholder="e.g. 2 sandwiches"
                        className="h-9 rounded-xl bg-background text-sm font-normal normal-case tracking-normal"
                      />
                    </label>
                    <Button
                      variant="secondary"
                      className="shrink-0 rounded-xl"
                      onClick={() => setRecipeOpen(recipeOpen === item.id ? null : item.id)}
                    >
                      <NotebookPen className="h-4 w-4" aria-hidden="true" />
                      {item.recipe ? "Edit Recipe" : "Add Recipe"}
                    </Button>
                  </div>

                  {recipeOpen === item.id && (
                    <Textarea
                      value={item.recipe}
                      onChange={(e) => onUpdateItem(item.id, { recipe: e.target.value })}
                      placeholder={"Ingredients\n• Bread\n• Butter\n\nSteps\n1. Apply butter."}
                      rows={6}
                      className="mt-3 rounded-2xl bg-background"
                    />
                  )}
                </li>
              ))}
            </ul>
          )}

          {data.items.length > 0 && (
            <div className="space-y-3">
              <Button
                onClick={askAi}
                disabled={loading}
                variant="secondary"
                className="w-full rounded-2xl"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                )}
                {loading ? "Finding dishes…" : `What can I make for ${meal.label.toLowerCase()}?`}
              </Button>

              {error && (
                <p className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {error}
                </p>
              )}

              {suggestions.length > 0 && (
                <ul className="space-y-3">
                  {suggestions.map((s) => (
                    <li key={s.name} className="rounded-2xl border border-border bg-background p-4">
                      <p className="font-display text-base font-semibold">{s.name}</p>
                      {s.usesItems.length > 0 && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Uses: {s.usesItems.join(", ")}
                        </p>
                      )}
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{s.recipe}</p>
                      <Button
                        variant="ghost"
                        className="mt-2 rounded-xl px-2"
                        onClick={() => onAddSuggestion(s.name, s.recipe)}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" /> Save as dish
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Recipe Notes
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
                placeholder={"Ingredients\n------------\n• Bread\n• Butter\n• Cheese\n\nSteps\n---------\n1. Apply butter.\n2. Add cheese.\n3. Toast for 5 minutes."}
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
