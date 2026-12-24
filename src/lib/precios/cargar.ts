import { normalizarProducto } from "./normalizar";
import { PROXY_URL, urlDatos } from "./proxy";
import { SUPERS, type Catalogo, type Super } from "./tipos";

type FetchImpl = typeof fetch;

function esSuper(v: unknown): v is Super {
  return typeof v === "string" && (SUPERS as readonly string[]).includes(v);
}

/** Descarga el catálogo completo del proxy y lo normaliza. */
export async function cargarCatalogo(opts?: {
  base?: string;
  fetchImpl?: FetchImpl;
}): Promise<Catalogo> {
  const base = opts?.base ?? PROXY_URL;
  const f = opts?.fetchImpl ?? fetch;
  const resp = await f(urlDatos(base));
  const data = (await resp.json()) as {
    actualizado?: string;
    frescura?: Record<string, boolean>;
    productos?: Array<Record<string, unknown>>;
  };

  const productos = (data.productos ?? [])
    .map((raw) => (esSuper(raw.s) ? normalizarProducto(raw, raw.s) : null))
    .filter((p): p is NonNullable<typeof p> => p !== null);

  return {
    productos,
    actualizado: data.actualizado ?? null,
    frescura: (data.frescura ?? {}) as Catalogo["frescura"],
  };
}
