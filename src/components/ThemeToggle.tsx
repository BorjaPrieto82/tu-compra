"use client";

import { useEffect, useState } from "react";

type Tema = "light" | "dark";

export function ThemeToggle() {
  const [tema, setTema] = useState<Tema | null>(null);

  useEffect(() => {
    const actual = document.documentElement.getAttribute("data-theme");
    setTema(actual === "dark" ? "dark" : "light");
  }, []);

  function cambiar() {
    const nuevo: Tema = tema === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", nuevo);
    try {
      localStorage.setItem("tema", nuevo);
    } catch {
      // Sin almacenamiento disponible: el cambio aplica igual en esta sesión.
    }
    setTema(nuevo);
  }

  return (
    <button
      type="button"
      onClick={cambiar}
      aria-label={tema === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
      title="Cambiar tema"
      className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/15 text-lg backdrop-blur transition hover:bg-white/25 active:scale-95"
    >
      {tema === null ? "🌓" : tema === "dark" ? "☀️" : "🌙"}
    </button>
  );
}
