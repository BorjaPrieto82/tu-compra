import type { Super } from "@/lib/precios/tipos";

/** Un punto geográfico. */
export type Punto = { lat: number; lon: number };

/** Una tienda física de una de las cadenas. */
export type Tienda = {
  super: Super;
  nombre: string | null;
  lat: number;
  lon: number;
};

/** Una tienda con su distancia al punto de referencia. */
export type TiendaCercana = Tienda & { distanciaKm: number };
