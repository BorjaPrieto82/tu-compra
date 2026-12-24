import { normalizarTexto } from "./normalizar";
import type { Producto, Super } from "./tipos";

/** Términos de búsqueda normalizados (sin vacíos). */
function terminos(texto: string): string[] {
  return normalizarTexto(texto).split(" ").filter(Boolean);
}

function coincide(p: Producto, terms: string[]): boolean {
  const n = normalizarTexto(p.nombre);
  return terms.every((t) => n.includes(t));
}

/**
 * Productos cuyo nombre contiene todos los términos, de más barato a más caro.
 * Con texto vacío devuelve [].
 */
export function buscar(productos: Producto[], texto: string): Producto[] {
  const terms = terminos(texto);
  if (terms.length === 0) return [];
  return productos
    .filter((p) => coincide(p, terms))
    .sort((a, b) => a.precio - b.precio);
}

/** El producto más barato de cada cadena que coincide con la búsqueda. */
export function masBaratoPorSuper(
  productos: Producto[],
  texto: string,
): Partial<Record<Super, Producto>> {
  const out: Partial<Record<Super, Producto>> = {};
  for (const p of buscar(productos, texto)) {
    const actual = out[p.super];
    if (!actual || p.precio < actual.precio) out[p.super] = p;
  }
  return out;
}
