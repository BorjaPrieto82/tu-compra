"use client";

import { useEffect, useState } from "react";

interface PromptInstalacion extends Event {
  prompt: () => Promise<void>;
}

export function PWA() {
  const [evento, setEvento] = useState<PromptInstalacion | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvento(e as PromptInstalacion);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!evento) return null;

  return (
    <button
      type="button"
      onClick={async () => {
        await evento.prompt();
        setEvento(null);
      }}
      className="fixed bottom-4 right-4 z-[1000] rounded-full bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-lg"
    >
      Instalar app
    </button>
  );
}
