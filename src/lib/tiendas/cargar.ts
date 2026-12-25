import { SUPERS, type Super } from "@/lib/precios/tipos";
import { parsearTiendas } from "./parsear";
import type { Tienda } from "./tipos";

type FetchImpl = typeof fetch;

/**
 * Dataset estático de tiendas, pre-generado desde OpenStreetMap (api.php?tiendas=1).
 * Se sirve como fichero porque las tiendas cambian poco y así no dependemos de
 * Overpass en cada visita (su consulta nacional tarda ~1 min).
 */
export const TIENDAS_URL = "tiendas.json";

function esSuper(v: unknown): v is Super {
  return typeof v === "string" && (SUPERS as readonly string[]).includes(v);
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Mapea una tienda del formato reducido del proxy ({s,lat,lon,n}). */
function desdeReducido(raw: Record<string, unknown>): Tienda | null {
  if (!esSuper(raw.s)) return null;
  const lat = num(raw.lat);
  const lon = num(raw.lon);
  if (lat === null || lon === null) return null;
  return {
    super: raw.s,
    nombre: typeof raw.n === "string" ? raw.n : null,
    lat,
    lon,
  };
}

/** Descarga las tiendas de las cadenas desde el dataset estático. */
export async function cargarTiendas(opts?: {
  url?: string;
  fetchImpl?: FetchImpl;
}): Promise<Tienda[]> {
  const url = opts?.url ?? TIENDAS_URL;
  const f = opts?.fetchImpl ?? fetch;
  const resp = await f(url);
  const data = (await resp.json()) as {
    tiendas?: Array<Record<string, unknown>>;
    elements?: unknown[];
  };

  if (Array.isArray(data.tiendas)) {
    return data.tiendas
      .map(desdeReducido)
      .filter((t): t is Tienda => t !== null);
  }
  if (Array.isArray(data.elements)) {
    return parsearTiendas(data);
  }
  return [];
}
