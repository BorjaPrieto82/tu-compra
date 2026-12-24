import { describe, expect, it } from "vitest";
import { euros, precioRefTexto } from "./formato";
import type { Producto } from "./tipos";

const base: Producto = {
  id: "x",
  super: "dia",
  nombre: "x",
  marca: null,
  precio: 1,
  precioRef: null,
  formatoRef: null,
  foto: null,
};

describe("euros", () => {
  it("formatea con coma y símbolo", () => {
    expect(euros(1.05)).toBe("1,05 €");
    expect(euros(2)).toBe("2,00 €");
    expect(euros(0.9)).toBe("0,90 €");
  });
});

describe("precioRefTexto", () => {
  it("muestra el precio por unidad de referencia", () => {
    expect(precioRefTexto({ ...base, precioRef: 1.4, formatoRef: "kg" })).toBe(
      "1,40 €/kg",
    );
  });
  it("vacío si falta el precio de referencia", () => {
    expect(precioRefTexto(base)).toBe("");
  });
});
