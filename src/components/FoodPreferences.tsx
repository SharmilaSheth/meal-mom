
import { useEffect, useState } from "react";

export type FoodPreferencesData = {
  cuisines: string[];
  diet: string;
  allergens: string[];
  healthGoals: string[];
  dislikedIngredients: string;
};

const defaultPreferences: FoodPreferencesData = {
  cuisines: [],
  diet: "No restriction",
  allergens: [],
  healthGoals: [],
  dislikedIngredients: "",
};

const STORAGE_KEY = "mom-secret-preferences";

export function getFoodPreferences(): FoodPreferencesData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...defaultPreferences, ...JSON.parse(saved) } : defaultPreferences;
  } catch {
    return defaultPreferences;
  }
}

const cuisinesList = [
  "South Indian", "North Indian", "Chinese", "Italian",
  "Mexican", "Continental", "Japanese"
];

const allergensList = [
  "Dairy", "Peanuts", "Tree nuts", "Eggs", "Soy",
  "Gluten/Wheat", "Fish", "Shellfish", "Sesame"
];

const goalsList = [
  "Low fat", "Low sugar", "High protein",
  "High fibre", "Low sodium", "Balanced nutrition"
];

export default function FoodPreferences() {
  const [preferences, setPreferences] =
    useState<FoodPreferencesData>(getFoodPreferences);

  const [customAllergen, setCustomAllergen] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  }, [preferences]);

  function toggleItem(key: "cuisines" | "allergens" | "healthGoals", item: string) {
    setPreferences((previous) => ({
      ...previous,
      [key]: previous[key].includes(item)
        ? previous[key].filter((value) => value !== item)
        : [...previous[key], item],
    }));
  }

  return (
    <div className="max-w-2xl mx-auto p-5 space-y-6">
      <h2 className="text-2xl font-bold">Food Preferences</h2>

      <section>
        <h3 className="font-semibold mb-2">Preferred Cuisines</h3>
        <div className="flex flex-wrap gap-2">
          {cuisinesList.map((item) => (
            <button key={item} type="button"
              onClick={() => toggleItem("cuisines", item)}
              className={`border rounded-full px-3 py-2 ${
                preferences.cuisines.includes(item)
                  ? "bg-green-600 text-white"
                  : "bg-white"
              }`}>
              {item}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-semibold mb-2">Dietary Type</h3>
        <select className="border rounded-lg p-2 w-full"
          value={preferences.diet}
          onChange={(e) => setPreferences({
            ...preferences, diet: e.target.value
          })}>
          {["No restriction", "Vegetarian", "Non-vegetarian",
            "Vegan", "Eggetarian"].map((item) =>
            <option key={item}>{item}</option>
          )}
        </select>
      </section>

      <section>
        <h3 className="font-semibold mb-2">Allergens to Avoid</h3>
        <div className="flex flex-wrap gap-2">
          {allergensList.map((item) => (
            <button key={item} type="button"
              onClick={() => toggleItem("allergens", item)}
              className={`border rounded-full px-3 py-2 ${
                preferences.allergens.includes(item)
                  ? "bg-red-600 text-white"
                  : "bg-white"
              }`}>
              {item}
            </button>
          ))}
        </div>
        <div className="flex gap-2 mt-3">
          <input className="border rounded-lg p-2 flex-1"
            placeholder="Add another allergen"
            value={customAllergen}
            onChange={(e) => setCustomAllergen(e.target.value)} />
          <button type="button"
            className="bg-gray-200 rounded-lg px-4"
            onClick={() => {
              const item = customAllergen.trim();
              if (item && !preferences.allergens.includes(item)) {
                toggleItem("allergens", item);
              }
              setCustomAllergen("");
            }}>
            Add
          </button>
        </div>
      </section>

      <section>
        <h3 className="font-semibold mb-2">Health Goals</h3>
        <div className="flex flex-wrap gap-2">
          {goalsList.map((item) => (
            <button key={item} type="button"
              onClick={() => toggleItem("healthGoals", item)}
              className={`border rounded-full px-3 py-2 ${
                preferences.healthGoals.includes(item)
                  ? "bg-blue-600 text-white"
                  : "bg-white"
              }`}>
              {item}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-semibold mb-2">Ingredients to Dislike</h3>
        <textarea className="border rounded-lg p-3 w-full"
          placeholder="Example: mushrooms, bitter gourd..."
          value={preferences.dislikedIngredients}
          onChange={(e) => setPreferences({
            ...preferences,
            dislikedIngredients: e.target.value
          })} />
      </section>

      <p className="text-sm text-green-700">
        Your preferences are saved automatically.
      </p>
    </div>
  );
}

