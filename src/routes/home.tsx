import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, MicOff, Sparkles, X } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import logo from "@/assets/logo.png";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { MealSection } from "@/components/MealSection";
import { NutritionSummary } from "@/components/NutritionSummary";
import { getFoodPreferences } from "@/components/FoodPreferences";
import FoodPreferences from "@/components/FoodPreferences";
import { MEALS, useMealPlan, type DishSuggestion, type MealId } from "@/lib/meal-store";
import { planMeals, transcribeIngredientAudio } from "@/lib/suggestions.functions";

type LocalSpeechResult = {
  isFinal: boolean;
  readonly [index: number]: { transcript: string } | undefined;
};

type LocalSpeechEvent = {
  resultIndex: number;
  results: ArrayLike<LocalSpeechResult>;
};

type LocalSpeechRecognition = {
  processLocally: boolean;
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: LocalSpeechEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type LocalSpeechRecognitionConstructor = new () => LocalSpeechRecognition;

type SpeechRecognitionWindow = Window & {
  SpeechRecognition?: LocalSpeechRecognitionConstructor;
  webkitSpeechRecognition?: LocalSpeechRecognitionConstructor;
};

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
    setPantryNutrition,
    setSuggested,
  } = useMealPlan();
  const [openMeal, setOpenMeal] = useState<MealId | null>("breakfast");
  const [nameDraft, setNameDraft] = useState("");
  const [qtyDraft, setQtyDraft] = useState("");
  const nameInputRef = useRef<HTMLInputElement>(null);
  const speechRecognitionRef = useRef<LocalSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [voiceSupported, setVoiceSupported] = useState<boolean | null>(null);
  const [voiceAvailable, setVoiceAvailable] = useState<boolean | null>(null);
  const [voiceListening, setVoiceListening] = useState(false);
  const [onlineRecording, setOnlineRecording] = useState(false);
  const [voiceTranscribing, setVoiceTranscribing] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const getPlan = useServerFn(planMeals);
  const transcribeAudio = useServerFn(transcribeIngredientAudio);

  useEffect(() => {
    const speechWindow = window as SpeechRecognitionWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    let hasOnDeviceSpeech = false;
    if (Recognition) {
      try {
        hasOnDeviceSpeech = "processLocally" in new Recognition();
      } catch {
        hasOnDeviceSpeech = false;
      }
    }
    const hasRecordingFallback =
      typeof MediaRecorder !== "undefined" &&
      typeof navigator.mediaDevices?.getUserMedia === "function";
    setVoiceSupported(hasOnDeviceSpeech);
    setVoiceAvailable(hasOnDeviceSpeech || hasRecordingFallback);
    setVoiceMessage(
      hasOnDeviceSpeech
        ? "On-device speech is used when available. If unsupported, a short recording goes to the AI transcription service."
        : hasRecordingFallback
          ? "On-device speech isn't available here, so a short recording goes to the AI transcription service."
          : "Voice input isn't available in this browser. You can still type.",
    );
  }, []);

  useEffect(
    () => () => {
      speechRecognitionRef.current?.stop();
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        recorder.stop();
      }
      audioStreamRef.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

  const addItem = () => {
    addPantryItem(nameDraft, qtyDraft);
    setNameDraft("");
    setQtyDraft("");
    nameInputRef.current?.focus();
  };

  const startOnlineRecording = async () => {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setVoiceAvailable(false);
      setVoiceMessage("Voice input isn't available in this browser. You can still type.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioStreamRef.current = stream;
      audioChunksRef.current = [];

      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        setVoiceListening(false);
        setOnlineRecording(false);
        setVoiceMessage("Voice input couldn't start. Please try again or type your ingredient.");
        stream.getTracks().forEach((track) => track.stop());
        audioStreamRef.current = null;
        mediaRecorderRef.current = null;
      };
      recorder.onstop = async () => {
        setVoiceListening(false);
        setOnlineRecording(false);
        stream.getTracks().forEach((track) => track.stop());
        audioStreamRef.current = null;
        mediaRecorderRef.current = null;

        const audio = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        audioChunksRef.current = [];
        if (audio.size < 1024) {
          setVoiceMessage("The recording was too short. Please try again and speak for a moment.");
          return;
        }

        setVoiceTranscribing(true);
        setVoiceMessage("Transcribing your ingredient…");
        try {
          const extension = audio.type.includes("mp4") ? "mp4" : "webm";
          const formData = new FormData();
          formData.append(
            "audio",
            new File([audio], `ingredient-audio.${extension}`, { type: audio.type }),
          );
          const result = await transcribeAudio({ data: formData });
          if (result.error) {
            setVoiceMessage(result.error);
          } else if (result.transcript) {
            setNameDraft(result.transcript);
            setVoiceMessage("Check the ingredient, add its quantity, then press Enter.");
          } else {
            setVoiceMessage("I didn't hear an ingredient. Please try again.");
          }
        } catch {
          setVoiceMessage(
            "Voice transcription couldn't finish. Please try again or type your ingredient.",
          );
        } finally {
          setVoiceTranscribing(false);
        }
      };

      recorder.start();
      setOnlineRecording(true);
      setVoiceListening(true);
      setVoiceMessage(
        "Listening. Tap the microphone to stop; this short recording will be sent for transcription.",
      );
    } catch (recordingError) {
      const denied =
        recordingError instanceof DOMException &&
        (recordingError.name === "NotAllowedError" ||
          recordingError.name === "PermissionDeniedError");
      setVoiceListening(false);
      setOnlineRecording(false);
      setVoiceMessage(
        denied
          ? "Please allow microphone access to use voice input."
          : "Voice input couldn't start. Please try again or type your ingredient.",
      );
      audioStreamRef.current?.getTracks().forEach((track) => track.stop());
      audioStreamRef.current = null;
    }
  };

  const toggleVoiceInput = () => {
    if (voiceListening) {
      if (onlineRecording) {
        mediaRecorderRef.current?.stop();
      } else {
        speechRecognitionRef.current?.stop();
      }
      return;
    }

    const speechWindow = window as SpeechRecognitionWindow;
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!Recognition) {
      void startOnlineRecording();
      return;
    }

    const recognition = new Recognition();
    if (!("processLocally" in recognition)) {
      setVoiceSupported(false);
      void startOnlineRecording();
      return;
    }

    recognition.processLocally = true;
    recognition.lang = navigator.language || "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcripts: string[] = [];
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        const alternative = result?.[0];
        if (result?.isFinal && alternative?.transcript) transcripts.push(alternative.transcript);
      }
      const transcript = transcripts.join(" ").trim();
      if (transcript) {
        setNameDraft(transcript);
        setVoiceMessage("Check the ingredient, add its quantity, then press Enter.");
      } else {
        setVoiceMessage("I didn't hear an ingredient. Please try again.");
      }
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed") {
        setVoiceMessage("Please allow microphone access to use voice input.");
      } else if (event.error === "language-not-supported") {
        setVoiceMessage(
          "On-device voice input isn't available for your device language. You can still type.",
        );
      } else if (event.error !== "aborted") {
        setVoiceMessage("Voice input couldn't start. Please try again or type your ingredient.");
      }
    };
    recognition.onend = () => {
      setVoiceListening(false);
      setOnlineRecording(false);
      if (speechRecognitionRef.current === recognition) speechRecognitionRef.current = null;
    };

    try {
      speechRecognitionRef.current = recognition;
      setVoiceMessage(null);
      setVoiceListening(true);
      recognition.start();
    } catch {
      speechRecognitionRef.current = null;
      setVoiceListening(false);
      setVoiceMessage("Voice input couldn't start. Please try again or type your ingredient.");
    }
  };

  
  const askAi = async () => {
    setLoading(true);
    setError(null);
    try {
      const savedPreferences = getFoodPreferences();

      const result = await getPlan({
        data: {
          items: pantry.map((it) => ({
            name: it.name,
            quantity: it.quantity ?? "",
          })),
          preferences: savedPreferences,
        },
      });

      if (result.error) {
        setError(result.error);
      } else {
        setSuggested(result.plan);
        setPantryNutrition(result.pantryNutrition);
      }
    } catch {
      setError("Something went wrong while planning your meals.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 pb-16 pt-8 sm:px-6">
    <FoodPreferences />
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
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_80px_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_130px_auto]">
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
          <Button
            type="button"
            variant={voiceListening ? "destructive" : "outline"}
            size="icon"
            aria-label={
              voiceTranscribing
                ? "Transcribing voice input"
                : voiceListening
                  ? "Stop voice input"
                  : "Start voice input"
            }
            aria-pressed={voiceListening}
            disabled={voiceAvailable === false || voiceTranscribing}
            onClick={toggleVoiceInput}
            className="shrink-0 rounded-2xl"
          >
            {voiceListening ? (
              <MicOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Mic className="h-4 w-4" aria-hidden="true" />
            )}
          </Button>
        </div>

        <p aria-live="polite" className="mt-2 text-xs text-muted-foreground">
          {voiceMessage ??
            (voiceSupported === false
              ? "On-device speech isn't available here; a short recording will be sent for transcription."
              : "Use the microphone to speak one ingredient. On-device speech is used when available.")}
        </p>

        {pantry.length > 0 && (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {pantry.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl bg-secondary/60 p-2 text-sm font-semibold text-secondary-foreground"
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pl-2">
                  <span className="min-w-0 truncate">
                    {item.quantity ? `${item.name} · ${item.quantity}` : item.name}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removePantryItem(item.id)}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors hover:bg-secondary-foreground/10"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                {item.nutrition && <NutritionSummary estimate={item.nutrition} />}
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
