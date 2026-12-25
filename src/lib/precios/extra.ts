import { normalizarProducto } from "./normalizar";
import { SUPERS, type Catalogo, type Producto, type Super } from "./tipos";

/**
 * Carga y fusión del catálogo "extra": las cadenas que no cubre EasyCompra
 * (Consum, etc.), generadas por scripts/generar-precios.ts y publicadas como
 * public/precios-extra.json. Se intenta primero la copia del repo (fresca, la
 * regenera una GitHub Action a diario) y luego la incluida en el build.
 */

export const EXTRA_URL_REMOTO =
  "https://raw.githubusercontent.com/BorjaPrieto82/tu-compra/main/public/precios-extra.json";
export const EXTRA_URL_LOCAL = "precios-extra.json";

const FRESCO_MS = 48 * 60 * 60 * 1000;

type FetchImpl = typeof fetch;

export type CatalogoExtra = {
  productos: Producto[];
  cadenas: Record<string, { updated_at: string; count: number }>;
};

function esSuper(v: unknown): v is Super {
  return typeof v === "string" && (SUPERS as readonly string[]).includes(v);
}

/** Descarga precios-extra.json (primera URL que responda) y lo normaliza. */
export async function cargarExtra(opts?: {
  urls?: string[];
  fetchImpl?: FetchImpl;
}): Promise<CatalogoExtra> {
  const urls = opts?.urls ?? [EXTRA_URL_REMOTO, EXTRA_URL_LOCAL];
  const f = opts?.fetchImpl ?? fetch;
  for (const url of urls) {
    try {
      const resp = await f(url);
      if (!resp.ok) continue;
      const data = (await resp.json()) as {
        productos?: Array<Record<string, unknown>>;
        cadenas?: CatalogoExtra["cadenas"];
      };
      const productos = (data.productos ?? [])
        .map((raw) => (esSuper(raw.s) ? normalizarProducto(raw, raw.s) : null))
        .filter((p): p is Producto => p !== null);
      return { productos, cadenas: data.cadenas ?? {} };
    } catch {
      // Probar la siguiente URL.
    }
  }
  return { productos: [], cadenas: {} };
}

/** Une el catálogo de EasyCompra con el extra, marcando la frescura de cada cadena nueva. */
export function fusionarCatalogo(
  base: Catalogo,
  extra: CatalogoExtra,
  ahora: Date = new Date(),
): Catalogo {
  const frescura = { ...base.frescura };
  for (const [s, info] of Object.entries(extra.cadenas)) {
    if (esSuper(s)) {
      frescura[s] = ahora.getTime() - new Date(info.updated_at).getTime() < FRESCO_MS;
    }
  }
  return {
    productos: [...base.productos, ...extra.productos],
    actualizado: base.actualizado,
    frescura,
  };
}
