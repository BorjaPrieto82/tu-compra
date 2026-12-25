/** Las cadenas de supermercado que cubre la fuente de datos. */
export const SUPERS = [
  "mercadona",
  "carrefour",
  "dia",
  "lidl",
  "alimerka",
  "consum",
  "eroski",
  "caprabo",
  "bonarea",
  "gadis",
] as const;

export type Super = (typeof SUPERS)[number];

/** Nombre bonito de cada cadena para mostrar. */
export const NOMBRE_SUPER: Record<Super, string> = {
  mercadona: "Mercadona",
  carrefour: "Carrefour",
  dia: "Dia",
  lidl: "Lidl",
  alimerka: "Alimerka",
  consum: "Consum",
  eroski: "Eroski",
  caprabo: "Caprabo",
  bonarea: "bonÀrea",
  gadis: "Gadis",
};

/** Color de marca de cada cadena, para badges y marcadores del mapa. */
export const COLOR_SUPER: Record<Super, string> = {
  mercadona: "#16a34a",
  carrefour: "#005bab",
  dia: "#e3262e",
  lidl: "#0050aa",
  alimerka: "#5a9e2f",
  consum: "#ff6a13",
  eroski: "#e2001a",
  caprabo: "#702082",
  bonarea: "#c98a00",
  gadis: "#0d9488",
};

/** Un producto ya normalizado, listo para buscar y comparar. */
export type Producto = {
  id: string;
  super: Super;
  nombre: string;
  marca: string | null;
  /** Precio del producto en euros. */
  precio: number;
  /** Precio por unidad de referencia (p. ej. 1.4), o null si no se conoce. */
  precioRef: number | null;
  /** Unidad de referencia del precio por unidad (p. ej. "kg", "l"). */
  formatoRef: string | null;
  foto: string | null;
};

/** El catálogo descargado: productos y cuándo se actualizó cada cadena. */
export type Catalogo = {
  productos: Producto[];
  actualizado: string | null;
  frescura: Partial<Record<Super, boolean>>;
};
