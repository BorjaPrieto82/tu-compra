import type { Super } from "@/lib/precios/tipos";
import type { Punto, Tienda, TiendaCercana } from "./tipos";

const R_TIERRA_KM = 6371;

function rad(g: number): number {
  return (g * Math.PI) / 180;
}

/** Distancia en kilómetros entre dos puntos (fórmula del haversine). */
export function distanciaKm(a: Punto, b: Punto): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return R_TIERRA_KM * 2 * Math.asin(Math.sqrt(s));
}

/** Tiendas dentro del radio, con su distancia, de más cerca a más lejos. */
export function tiendasCercanas(
  tiendas: Tienda[],
  punto: Punto,
  radioKm: number,
): TiendaCercana[] {
  return tiendas
    .map((t) => ({ ...t, distanciaKm: distanciaKm(punto, t) }))
    .filter((t) => t.distanciaKm <= radioKm)
    .sort((a, b) => a.distanciaKm - b.distanciaKm);
}

/** Conjunto de cadenas con al menos una tienda dentro del radio. */
export function cadenasCercanas(
  tiendas: Tienda[],
  punto: Punto,
  radioKm: number,
): Set<Super> {
  const out = new Set<Super>();
  for (const t of tiendasCercanas(tiendas, punto, radioKm)) out.add(t.super);
  return out;
}
