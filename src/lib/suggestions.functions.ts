import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { recipeKey, type DishSuggestion, type MealId, type NutritionEstimate } from "./meal-store";

const IngredientInputSchema = z.object({
  name: z.string().trim().min(1).max(100),
  quantity: z.string().trim().max(120),
});

const PreferencesInputSchema = z.object({
  cuisines: z.array(z.string().trim().max(60)).max(30).default([]),
  diet: z.string().trim().max(60).default("No restriction"),
  allergens: z.array(z.string().trim().max(60)).max(40).default([]),
  healthGoals: z.array(z.string().trim().max(60)).max(30).default([]),
  dislikedIngredients: z.string().trim().max(500).default(""),
});

const PlanInputSchema = z.object({
  items: z.array(IngredientInputSchema).min(1).max(60),
  preferences: PreferencesInputSchema.optional(),
});

const NutritionSchema = z.object({
  caloriesKcal: z.number().finite().nonnegative(),
  proteinGrams: z.number().finite().nonnegative(),
  carbsGrams: z.number().finite().nonnegative(),
  fatGrams: z.number().finite().nonnegative(),
  basis: z.string().trim().min(1).max(100),
});

const DishSuggestionSchema = z.object({
  name: z.string().trim().min(1).max(100),
  usesItems: z.array(z.string().trim().min(1).max(100)),
  recipe: z.string().trim().min(1).max(3000),
  nutrition: NutritionSchema,
});

const MealIdeasSchema = z.object({
  pantryNutrition: z.array(
    z.object({
      name: z.string().trim().min(1).max(100),
      nutrition: NutritionSchema,
    }),
  ),
  plan: z.object({
    breakfast: z.array(DishSuggestionSchema).min(2).max(2),
    lunch: z.array(DishSuggestionSchema).min(2).max(2),
    snacks: z.array(DishSuggestionSchema).min(2).max(2),
    dinner: z.array(DishSuggestionSchema).min(2).max(2),
  }),
});

type PlanMealsResult = {
  plan: Partial<Record<MealId, DishSuggestion[]>>;
  pantryNutrition: Record<string, NutritionEstimate>;
  error?: string;
};

const emptyPlanResult = (error: string): PlanMealsResult => ({
  plan: {},
  pantryNutrition: {},
  error,
});

export const planMeals = createServerFn({ method: "POST" })
  .inputValidator((input) => PlanInputSchema.parse(input))
  .handler(async ({ data }): Promise<PlanMealsResult> => {
    const {
      streamChatCompletion,
      GatewayError,
      PaymentRequiredError,
      PermissionDeniedError,
      RateLimitError,
    } = await import("@lovable.dev/ai-gateway");

    const preferences = data.preferences;
    const preferencesPrompt = `IMPORTANT FOOD PREFERENCES:
- Preferred cuisines: ${JSON.stringify(preferences?.cuisines ?? [])}
- Dietary type: ${preferences?.diet || "No restriction"}
- Allergens to strictly avoid: ${JSON.stringify(preferences?.allergens ?? [])}
- Health goals: ${JSON.stringify(preferences?.healthGoals ?? [])}
- Disliked ingredients: ${preferences?.dislikedIngredients || "None"}

Follow these preferences when creating every recipe.
Never include selected allergens, even if they are available in the pantry.
Avoid disliked ingredients.`;

    const prompt = `You are a practical family meal planner. Use the family's available ingredients and quantities to create two simple, child-friendly ideas for each meal: breakfast, lunch, snacks, and dinner. Do not rely on ingredients that are not listed, except water. Respect the quantities and never suggest using more than the family has. Recipes must be clear and easy to follow.

Also estimate nutrition for each listed pantry item at the full available quantity (or one typical item if no quantity is given), and for each recipe per serving. These are approximate estimates, not medical advice. Use non-negative numbers for caloriesKcal, proteinGrams, carbsGrams, and fatGrams. Give a short basis such as "all 6 eggs", "1 medium tomato", or "per serving".

Return only a JSON object with a pantryNutrition array and a plan object. Use each pantry item name exactly as supplied. The pantryNutrition array must have one object per pantry item, shaped like {"name":"exact pantry item name","nutrition":{"caloriesKcal":0,"proteinGrams":0,"carbsGrams":0,"fatGrams":0,"basis":"basis"}}.

The plan object must contain breakfast, lunch, snacks, and dinner arrays, each with exactly two complete dish objects. Each dish must have this shape: {"name":"dish name","usesItems":["ingredient"],"recipe":"ingredients and numbered steps","nutrition":{"caloriesKcal":0,"proteinGrams":0,"carbsGrams":0,"fatGrams":0,"basis":"per serving"}}. Do not return empty meal lists.

${preferencesPrompt}

Pantry items and available quantities:
${JSON.stringify(data.items)}`;

    try {
      const stream = await streamChatCompletion({
        model: "google/gemini-3.8-flash",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
      });

      let output = "";
      for await (const event of stream) {
        if ("choices" in event) {
          const content = event.choices[0]?.delta.content;
          if (typeof content === "string") output += content;
        }
      }

      const parsed = MealIdeasSchema.safeParse(JSON.parse(output));
      if (!parsed.success) {
        return emptyPlanResult("Meal ideas couldn't be prepared. Please try again.");
      }

      const pantryNutrition: Record<string, NutritionEstimate> = {};
      for (const estimate of parsed.data.pantryNutrition) {
        const key = recipeKey(estimate.name);
        if (data.items.some((item) => recipeKey(item.name) === key)) {
          pantryNutrition[key] = estimate.nutrition;
        }
      }

      return {
        plan: parsed.data.plan,
        pantryNutrition,
      };
    } catch (error) {
      if (error instanceof PaymentRequiredError) {
        return emptyPlanResult("AI credits are unavailable right now. Please try again later.");
      }
      if (error instanceof RateLimitError) {
        return emptyPlanResult(
          "Meal planning is busy right now. Please wait a moment and try again.",
        );
      }
      if (error instanceof PermissionDeniedError) {
        return emptyPlanResult("Meal planning is unavailable right now. Please try again later.");
      }
      if (error instanceof GatewayError) {
        return emptyPlanResult("Meal ideas couldn't be prepared. Please try again.");
      }
      return emptyPlanResult("Something went wrong while planning your meals.");
    }
  });

export const transcribeIngredientAudio = createServerFn({ method: "POST" })
  .inputValidator((input) => {
    if (!(input instanceof FormData)) throw new Error("Audio recording is missing.");
    const audio = input.get("audio");
    if (!(audio instanceof Blob)) throw new Error("Audio recording is missing.");
    if (audio.size < 1024) throw new Error("The recording was too short. Please try again.");
    return { audio };
  })
  .handler(async ({ data }) => {
    const { transcribeAudio, GatewayError, PaymentRequiredError, PermissionDeniedError } =
      await import("@lovable.dev/ai-gateway");

    try {
      const result = await transcribeAudio({
        model: "openai/gpt-transcribe",
        file: data.audio,
        prompt: "Transcribe the spoken food ingredient names and quantities accurately.",
      });
      const transcript = typeof result === "string" ? result : result.text;
      return { transcript: transcript.trim() };
    } catch (error) {
      if (error instanceof PaymentRequiredError) {
        return {
          transcript: "",
          error: "AI credits are unavailable right now. You can type the ingredient instead.",
        };
      }
      if (error instanceof PermissionDeniedError) {
        return {
          transcript: "",
          error:
            "Voice transcription is unavailable right now. You can type the ingredient instead.",
        };
      }
      if (error instanceof GatewayError) {
        return {
          transcript: "",
          error: "Voice transcription couldn't finish. Please try again or type the ingredient.",
        };
      }
      return {
        transcript: "",
        error: "Voice transcription couldn't finish. Please try again or type the ingredient.",
      };
    }
  });
