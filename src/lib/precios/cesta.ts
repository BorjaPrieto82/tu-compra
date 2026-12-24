import { masBaratoPorSuper } from "./buscar";
import { SUPERS, type Producto, type Super } from "./tipos";

/** Para un producto de la lista, el más barato de cada súper que lo tiene. */
export type LineaCesta = {
  termino: string;
  porSuper: Partial<Record<Super, Producto>>;
};

/** Lo que cuesta la lista entera en una cadena. */
export type TotalSuper = {
  super: Super;
  total: number;
  encontrados: number;
  faltan: string[];
};

export type ResultadoCesta = {
  lineas: LineaCesta[];
  totales: TotalSuper[];
};

function redondear(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Para cada producto de la lista busca el más barato de cada súper y suma por
 * cadena. Ordena las cadenas poniendo primero las que tienen todos los
 * productos (comparación justa) y, dentro de eso, de más barata a más cara.
 */
export function calcularCesta(
  productos: Producto[],
  terminos: string[],
): ResultadoCesta {
  const limpios = terminos.map((t) => t.trim()).filter(Boolean);
  if (limpios.length === 0) return { lineas: [], totales: [] };

  const lineas: LineaCesta[] = limpios.map((termino) => ({
    termino,
    porSuper: masBaratoPorSuper(productos, termino),
  }));

  const totales: TotalSuper[] = [];
  for (const sup of SUPERS) {
    let total = 0;
    const faltan: string[] = [];
    for (const l of lineas) {
      const p = l.porSuper[sup];
      if (p) total += p.precio;
      else faltan.push(l.termino);
    }
    const encontrados = lineas.length - faltan.length;
    if (encontrados > 0) {
      totales.push({ super: sup, total: redondear(total), encontrados, faltan });
    }
  }

  totales.sort(
    (a, b) => b.encontrados - a.encontrados || a.total - b.total,
  );

  return { lineas, totales };
}
