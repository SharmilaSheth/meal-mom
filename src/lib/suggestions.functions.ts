import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  meal: z.string().min(1).max(40),
  items: z.array(z.string().min(1).max(80)).min(1).max(40),
});

export type DishSuggestion = {
  name: string;
  usesItems: string[];
  recipe: string;
};

export const suggestDishes = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<{ suggestions: DishSuggestion[]; error?: string }> => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) return { suggestions: [], error: "AI is not configured yet." };

    const prompt = `A parent has these ingredients available at home: ${data.items.join(", ")}.
Suggest 3 kid-friendly ${data.meal.toLowerCase()} dishes they can make mostly with these ingredients.
For each dish give a short recipe with an "Ingredients" list and numbered "Steps" (max 6 steps).
Reply with JSON only: {"suggestions":[{"name":"...","usesItems":["..."],"recipe":"Ingredients\\n• ...\\n\\nSteps\\n1. ..."}]}`;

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
      if (res.status === 429) return { suggestions: [], error: "Too many requests — try again in a moment." };
      if (res.status === 402) return { suggestions: [], error: "AI credits are used up. Add credits to keep suggesting dishes." };
      return { suggestions: [], error: "Could not get suggestions right now." };
    }

    const payload = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = payload.choices?.[0]?.message?.content ?? "";

    try {
      const parsed = JSON.parse(content) as { suggestions?: unknown };
      const list = z
        .array(
          z.object({
            name: z.string(),
            usesItems: z.array(z.string()).default([]),
            recipe: z.string(),
          }),
        )
        .parse(parsed.suggestions ?? []);
      return { suggestions: list.slice(0, 4) };
    } catch {
      return { suggestions: [], error: "The suggestions came back unreadable — please try again." };
    }
  });
