import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import logo from "@/assets/logo.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MOM'S SECRET — Kids' Meal Planner for Busy Mornings" },
      {
        name: "description",
        content:
          "MOM'S SECRET helps working mothers plan breakfast, lunch, snacks and dinner for their kids — enter the ingredients you have at home and get meal ideas with recipes in one place.",
      },
      { property: "og:title", content: "MOM'S SECRET — Kids' Meal Planner" },
      {
        property: "og:description",
        content: "Enter your ingredients and get meal ideas for the whole day.",
      },
    ],
  }),
  component: Splash,
});

function Splash() {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = window.setTimeout(() => navigate({ to: "/home" }), 2500);
    return () => window.clearTimeout(timer);
  }, [navigate]);

  return (
    <main className="grid min-h-screen place-items-center bg-gradient-splash px-6 text-center">
      <div className="animate-in fade-in zoom-in-95 duration-700">
        <img
          src={logo}
          alt="MOM'S SECRET logo"
          width={816}
          height={816}
          className="mx-auto h-40 w-40 drop-shadow-xl sm:h-52 sm:w-52"
        />
        <h1 className="mt-6 font-display text-4xl font-bold tracking-tight sm:text-5xl">
          MOM'S SECRET
        </h1>
        <p className="mt-3 text-sm text-muted-foreground sm:text-base">
          Meal ideas for your little ones, ready before the school bus.
        </p>
        <Link
          to="/home"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-primary px-7 py-3 text-sm font-semibold text-primary-foreground shadow-soft transition-transform hover:scale-105"
        >
          Get Started
        </Link>
      </div>
    </main>
  );
}
