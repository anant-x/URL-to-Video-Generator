"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

const messages = [
  "Scraping site...",
  "Writing script...",
  "Building scenes...",
  "Rendering with Remotion..."
];

export function LoadingState() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % messages.length);
    }, 1800);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="mt-4 flex items-center gap-3 rounded-lg border border-[#d5e4d9] bg-[#f2fbf5] px-4 py-3 text-sm font-medium text-[#165f3b]">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      <span>{messages[index]}</span>
    </div>
  );
}
