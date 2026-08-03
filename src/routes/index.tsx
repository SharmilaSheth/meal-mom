import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import logo from "@/assets/logo.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Little Plates — Kids' Meal Planner for Busy Mornings" },
      {
        name: "description",
        content:
          "Little Plates helps working mothers plan breakfast, lunch, snacks and dinner for their kids in seconds, with items, quantities and recipe notes in one place.",
      },
      { property: "og:title", content: "Little Plates — Kids' Meal Planner" },
      {
        property: "og:description",
        content: "Plan breakfast, lunch, snacks and dinner for your kids in seconds.",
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
          alt="Little Plates logo"
          width={816}
          height={816}
          className="mx-auto h-40 w-40 drop-shadow-xl sm:h-52 sm:w-52"
        />
        <h1 className="mt-6 font-display text-4xl font-bold tracking-tight sm:text-5xl">
          Little Plates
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
