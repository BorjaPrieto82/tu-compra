import { describe, expect, it } from "vitest";
import { calcularCesta } from "./cesta";
import type { Producto, Super } from "./tipos";

function prod(sup: Super, nombre: string, precio: number): Producto {
  return {
    id: `${sup}:${nombre}`,
    super: sup,
    nombre,
    marca: null,
    precio,
    precioRef: null,
    formatoRef: null,
    foto: null,
  };
}

const catalogo: Producto[] = [
  prod("mercadona", "Leche entera Hacendado", 0.9),
  prod("carrefour", "Leche entera Carrefour", 1.0),
  prod("dia", "Leche entera Dia", 0.85),
  prod("mercadona", "Huevos grandes Hacendado", 1.8),
  prod("carrefour", "Huevos grandes Carrefour", 2.0),
  // Dia no tiene huevos en el catálogo
];

describe("calcularCesta", () => {
  it("por cada producto de la lista guarda el más barato de cada súper", () => {
    const { lineas } = calcularCesta(catalogo, ["leche entera", "huevos"]);
    expect(lineas).toHaveLength(2);
    expect(lineas[0].termino).toBe("leche entera");
    expect(lineas[0].porSuper.dia?.precio).toBe(0.85);
  });

  it("ordena los súper: primero los que tienen todo, luego por precio total", () => {
    const { totales } = calcularCesta(catalogo, ["leche entera", "huevos"]);
    // Mercadona (0.9+1.8=2.7, 2 items) y Carrefour (1.0+2.0=3.0, 2 items)
    // tienen todo; Dia solo la leche (1 item) va después aunque sea barato.
    expect(totales.map((t) => t.super)).toEqual([
      "mercadona",
      "carrefour",
      "dia",
    ]);
    expect(totales[0]).toMatchObject({ total: 2.7, encontrados: 2, faltan: [] });
    expect(totales[2]).toMatchObject({
      super: "dia",
      encontrados: 1,
      faltan: ["huevos"],
    });
  });

  it("con lista vacía devuelve todo vacío", () => {
    expect(calcularCesta(catalogo, [])).toEqual({ lineas: [], totales: [] });
  });
});
