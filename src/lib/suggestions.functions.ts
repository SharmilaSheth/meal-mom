import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  items: z
    .array(
      z.object({
        name: z.string().min(1).max(80),
        quantity: z.string().max(40).catch(""),
      }),
    )
    .min(1)
    .max(40),
});

export type DishSuggestion = {
  name: string;
  usesItems: string[];
  recipe: string;
};

export type MealPlanSuggestion = Record<
  "breakfast" | "lunch" | "snacks" | "dinner",
  DishSuggestion[]
>;

const MEAL_IDS = ["breakfast", "lunch", "snacks", "dinner"] as const;

const DishList = z
  .array(
    z.object({
      name: z.string(),
      usesItems: z.array(z.string()).default([]),
      recipe: z.string(),
    }),
  )
  .catch([])
  .transform((list) => list.slice(0, 3));

export const planMeals = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(
    async ({ data }): Promise<{ plan: Partial<MealPlanSuggestion>; error?: string }> => {
      const key = process.env["LOVABLE_API_KEY"];
      if (!key) return { plan: {}, error: "AI is not configured yet." };

      const itemLines = data.items
        .map((it) => (it.quantity ? `- ${it.name} (${it.quantity})` : `- ${it.name}`))
        .join("\n");
      const prompt = `A parent has these ingredients available at home (with the quantity they have, when given):
${itemLines}
For each meal — breakfast, lunch, snacks, dinner — suggest 2 kid-friendly dishes they can make mostly with these ingredients. Respect the available quantities — do not use more of an ingredient than they have.
For each dish give a short recipe with an "Ingredients" list and numbered "Steps" (max 6 steps).
Reply with JSON only, using exactly these keys:
{"breakfast":[{"name":"...","usesItems":["..."],"recipe":"Ingredients\\n• ...\\n\\nSteps\\n1. ..."}],"lunch":[...],"snacks":[...],"dinner":[...]}`;

      const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Lovable-API-Key": key,
          "X-Lovable-AIG-SDK": "fetch",
        },
        body: JSON.stringify({
          model: "google/gemini-3.6-flash",
          messages: [
            {
              role: "system",
              content:
                "You are a warm, practical cooking helper for busy parents. Keep recipes simple, healthy and quick. Always answer with valid JSON only.",
            },
            { role: "user", content: prompt },
          ],
          response_format: { type: "json_object" },
        }),
      });

      if (!res.ok) {
        const body = await res.text();
        console.error(`AI gateway failed [${res.status}]: ${body}`);
        if (res.status === 429) return { plan: {}, error: "Too many requests — try again in a moment." };
        if (res.status === 402)
          return { plan: {}, error: "AI credits are used up. Add credits to keep planning meals." };
        return { plan: {}, error: "Could not plan meals right now." };
      }

      const payload = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const content = payload.choices?.[0]?.message?.content ?? "";

      try {
        const parsed = JSON.parse(content) as Record<string, unknown>;
        const plan: Partial<MealPlanSuggestion> = {};
        for (const meal of MEAL_IDS) {
          plan[meal] = DishList.parse(parsed[meal] ?? []);
        }
        return { plan };
      } catch {
        return { plan: {}, error: "The meal plan came back unreadable — please try again." };
      }
    },
  );
