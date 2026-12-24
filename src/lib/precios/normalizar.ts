import type { Producto, Super } from "./tipos";

type Crudo = Record<string, unknown>;

function num(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function texto(v: unknown): string | null {
  return typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}

/** Minúsculas, sin acentos y con espacios colapsados, para comparar y buscar. */
export function normalizarTexto(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Convierte un producto crudo del dataset en un Producto. Devuelve null si no
 * tiene nombre o un precio válido (un producto sin precio no sirve para comparar).
 */
export function normalizarProducto(crudo: Crudo, sup: Super): Producto | null {
  const nombre = texto(crudo.name);
  const precio = num(crudo.unit_price);
  if (!nombre || precio === null || precio <= 0) return null;
  const idBase = texto(crudo.id) ?? texto(crudo.external_id) ?? nombre;
  return {
    id: idBase.startsWith(sup) ? idBase : `${sup}:${idBase}`,
    super: sup,
    nombre,
    marca: texto(crudo.brand),
    precio,
    precioRef: num(crudo.reference_price),
    formatoRef: texto(crudo.reference_format),
    foto: texto(crudo.photo_url),
  };
}
