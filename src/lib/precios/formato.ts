import type { Producto } from "./tipos";

/** Formatea un número como euros a la española: 1.05 -> "1,05 €". */
export function euros(n: number): string {
  return `${n.toFixed(2).replace(".", ",")} €`;
}

/** Precio por unidad de referencia, p. ej. "1,40 €/kg"; vacío si no se conoce. */
export function precioRefTexto(p: Producto): string {
  if (p.precioRef === null || !p.formatoRef) return "";
  return `${p.precioRef.toFixed(2).replace(".", ",")} €/${p.formatoRef}`;
}
