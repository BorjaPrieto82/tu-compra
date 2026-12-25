import { describe, expect, it } from "vitest";
import { cadenasCercanas, distanciaKm, tiendasCercanas } from "./geo";
import type { Tienda } from "./tipos";

describe("distanciaKm", () => {
  it("es 0 en el mismo punto", () => {
    expect(distanciaKm({ lat: 40, lon: -3 }, { lat: 40, lon: -3 })).toBe(0);
  });
  it("un grado de latitud son ~111 km", () => {
    const d = distanciaKm({ lat: 40, lon: 0 }, { lat: 41, lon: 0 });
    expect(d).toBeGreaterThan(110);
    expect(d).toBeLessThan(112);
  });
});

const centro = { lat: 40.4168, lon: -3.7038 };
const tiendas: Tienda[] = [
  { super: "mercadona", nombre: "Merca A", lat: 40.418, lon: -3.705 }, // ~0.2 km
  { super: "dia", nombre: "Dia B", lat: 40.45, lon: -3.75 }, // ~5 km
  { super: "lidl", nombre: "Lidl C", lat: 40.9, lon: -3.7 }, // ~54 km (fuera)
  { super: "mercadona", nombre: "Merca D", lat: 40.42, lon: -3.71 }, // ~0.6 km
];

describe("tiendasCercanas", () => {
  it("devuelve las del radio, con distancia y ordenadas de cerca a lejos", () => {
    const r = tiendasCercanas(tiendas, centro, 10);
    expect(r.map((t) => t.nombre)).toEqual(["Merca A", "Merca D", "Dia B"]);
    expect(r[0].distanciaKm).toBeLessThan(r[1].distanciaKm);
    expect(r.every((t) => t.distanciaKm <= 10)).toBe(true);
  });
});

describe("cadenasCercanas", () => {
  it("da el conjunto de cadenas con alguna tienda en el radio", () => {
    const c = cadenasCercanas(tiendas, centro, 10);
    expect([...c].sort()).toEqual(["dia", "mercadona"]);
  });
  it("vacío si no hay punto o no hay tiendas cerca", () => {
    expect(cadenasCercanas(tiendas, centro, 0.01).size).toBe(0);
  });
});
