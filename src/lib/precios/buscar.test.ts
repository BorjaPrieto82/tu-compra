import { describe, expect, it } from "vitest";
import { buscar, masBaratoPorSuper } from "./buscar";
import type { Producto, Super } from "./tipos";

function prod(
  sup: Super,
  nombre: string,
  precio: number,
  extra: Partial<Producto> = {},
): Producto {
  return {
    id: `${sup}:${nombre}:${precio}`,
    super: sup,
    nombre,
    marca: null,
    precio,
    precioRef: null,
    formatoRef: null,
    foto: null,
    ...extra,
  };
}

const catalogo: Producto[] = [
  prod("mercadona", "Yogur griego natural Hacendado", 1.5),
  prod("carrefour", "Yogur griego natural Carrefour", 2.09),
  prod("dia", "Yogur griego azucarado Dia", 1.2),
  prod("mercadona", "Leche entera Hacendado", 0.9),
  prod("lidl", "Yogur griego natural Milbona", 1.1),
];

describe("buscar", () => {
  it("devuelve los que contienen todos los términos, ordenados por precio", () => {
    const r = buscar(catalogo, "yogur griego natural");
    expect(r.map((p) => p.super)).toEqual(["lidl", "mercadona", "carrefour"]);
  });

  it("ignora acentos y mayúsculas", () => {
    expect(buscar(catalogo, "LECHE").map((p) => p.nombre)).toEqual([
      "Leche entera Hacendado",
    ]);
  });

  it("devuelve [] con texto vacío", () => {
    expect(buscar(catalogo, "   ")).toEqual([]);
  });

  it("ordena por precio por kilo/litro, con los sin referencia al final", () => {
    const cat: Producto[] = [
      prod("mercadona", "Leche A", 1.0, { precioRef: 1.0, formatoRef: "l" }),
      prod("dia", "Leche B", 0.9, { precioRef: 1.5, formatoRef: "l" }),
      prod("lidl", "Leche C", 1.2, { precioRef: null }),
    ];
    const r = buscar(cat, "leche", "precioRef");
    expect(r.map((p) => p.super)).toEqual(["mercadona", "dia", "lidl"]);
  });
});

describe("masBaratoPorSuper", () => {
  it("da el producto más barato de cada súper que coincide", () => {
    const m = masBaratoPorSuper(catalogo, "yogur griego");
    expect(m.mercadona?.precio).toBe(1.5);
    expect(m.carrefour?.precio).toBe(2.09);
    expect(m.dia?.precio).toBe(1.2);
    expect(m.lidl?.precio).toBe(1.1);
    expect(m.alimerka).toBeUndefined();
  });
});
