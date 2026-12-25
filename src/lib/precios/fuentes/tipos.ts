/**
 * Un producto crudo tal como lo sirve el proxy EasyCompra (api.php?datos=1):
 * los parsers de cada cadena nueva producen este mismo formato, de modo que la
 * web pueda reutilizar `normalizarProducto` sin cambios.
 */
export type ProductoCrudo = {
  /** Clave de la cadena (mercadona, consum, eroski…). */
  s: string;
  id: string;
  name: string;
  brand?: string;
  /** Precio del producto en euros. */
  unit_price: number;
  /** Precio por unidad de referencia (€/kg, €/l…), ya normalizado. */
  reference_price?: number;
  /** Unidad de referencia (kg, l, ud…). */
  reference_format?: string;
  photo_url?: string;
};
