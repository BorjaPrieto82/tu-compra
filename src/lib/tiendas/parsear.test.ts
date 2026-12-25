import { describe, expect, it } from "vitest";
import { parsearTiendas, superDesdeBrand } from "./parsear";

describe("superDesdeBrand", () => {
  it("reconoce las variantes de marca de cada cadena", () => {
    expect(superDesdeBrand("Mercadona")).toBe("mercadona");
    expect(superDesdeBrand("Carrefour Express")).toBe("carrefour");
    expect(superDesdeBrand("La Plaza de DIA")).toBe("dia");
    expect(superDesdeBrand("Día")).toBe("dia");
    expect(superDesdeBrand("Lidl")).toBe("lidl");
    expect(superDesdeBrand("Alimerka")).toBe("alimerka");
  });
  it("no confunde otras marcas", () => {
    expect(superDesdeBrand("Diagonal Mar")).toBeNull();
    expect(superDesdeBrand("Aldi")).toBeNull();
    expect(superDesdeBrand("")).toBeNull();
  });
});

describe("parsearTiendas", () => {
  it("convierte elementos Overpass (nodos y vías) en tiendas", () => {
    const json = {
      elements: [
        { type: "node", lat: 40.4, lon: -3.7, tags: { brand: "Mercadona", name: "Mercadona Sol" } },
        { type: "way", center: { lat: 40.5, lon: -3.6 }, tags: { brand: "Lidl" } },
        { type: "node", lat: 40.6, lon: -3.5, tags: { shop: "supermarket", name: "Carrefour Market" } },
        { type: "node", lat: 40.7, lon: -3.4, tags: { brand: "Aldi" } }, // descartar
        { type: "node", tags: { brand: "Dia" } }, // sin coords, descartar
      ],
    };
    const t = parsearTiendas(json);
    expect(t).toHaveLength(3);
    expect(t[0]).toEqual({
      super: "mercadona",
      nombre: "Mercadona Sol",
      lat: 40.4,
      lon: -3.7,
    });
    expect(t[1]).toMatchObject({ super: "lidl", lat: 40.5, lon: -3.6 });
    expect(t[2]).toMatchObject({ super: "carrefour", nombre: "Carrefour Market" });
  });

  it("devuelve [] con entrada inesperada", () => {
    expect(parsearTiendas({})).toEqual([]);
    expect(parsearTiendas(null)).toEqual([]);
  });
});
