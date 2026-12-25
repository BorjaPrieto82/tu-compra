import { normalizarTexto } from "@/lib/precios/normalizar";
import type { Super } from "@/lib/precios/tipos";
import type { Tienda } from "./tipos";

/** Deduce la cadena a partir de la marca (o el nombre) de OpenStreetMap. */
export function superDesdeBrand(texto: string | undefined | null): Super | null {
  const b = normalizarTexto(texto ?? "");
  if (!b) return null;
  if (b.includes("mercadona")) return "mercadona";
  if (b.includes("carrefour")) return "carrefour";
  if (b.includes("lidl")) return "lidl";
  if (b.includes("alimerka")) return "alimerka";
  // "dia" como palabra suelta (evita "diagonal"); "día" ya viene sin acento.
  if (/\bdia\b/.test(b)) return "dia";
  return null;
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Convierte la respuesta de Overpass en tiendas de nuestras cadenas. */
export function parsearTiendas(json: unknown): Tienda[] {
  const elements = (json as { elements?: unknown[] })?.elements;
  if (!Array.isArray(elements)) return [];
  const out: Tienda[] = [];
  for (const e of elements) {
    const el = e as {
      lat?: number;
      lon?: number;
      center?: { lat?: number; lon?: number };
      tags?: { brand?: string; name?: string };
    };
    const tags = el.tags ?? {};
    const sup = superDesdeBrand(tags.brand ?? tags.name);
    if (!sup) continue;
    const lat = num(el.lat) ?? num(el.center?.lat);
    const lon = num(el.lon) ?? num(el.center?.lon);
    if (lat === null || lon === null) continue;
    out.push({ super: sup, nombre: tags.name ?? tags.brand ?? null, lat, lon });
  }
  return out;
}
