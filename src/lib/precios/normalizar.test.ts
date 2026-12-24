import { describe, expect, it } from "vitest";
import { normalizarProducto, normalizarTexto } from "./normalizar";

describe("normalizarTexto", () => {
  it("pasa a minúsculas y quita acentos para poder buscar", () => {
    expect(normalizarTexto("Azúcar Morena")).toBe("azucar morena");
    expect(normalizarTexto("JAMÓN")).toBe("jamon");
    expect(normalizarTexto("  Leche   Entera ")).toBe("leche entera");
  });
});

describe("normalizarProducto", () => {
  const crudo = {
    id: "carrefour_VC4-485696",
    external_id: "VC4-485696",
    name: "Yogur griego natural Carrefour 1 kg",
    brand: "CARREFOUR",
    photo_url: "https://static.carrefour.es/x.jpg",
    unit_price: 2.09,
    reference_price: 2.09,
    reference_format: "kg",
    ean: "123",
  };

  it("mapea los campos crudos al producto", () => {
    expect(normalizarProducto(crudo, "carrefour")).toEqual({
      id: "carrefour_VC4-485696",
      super: "carrefour",
      nombre: "Yogur griego natural Carrefour 1 kg",
      marca: "CARREFOUR",
      precio: 2.09,
      precioRef: 2.09,
      formatoRef: "kg",
      foto: "https://static.carrefour.es/x.jpg",
    });
  });

  it("descarta productos sin precio válido", () => {
    expect(normalizarProducto({ ...crudo, unit_price: null }, "dia")).toBeNull();
    expect(normalizarProducto({ ...crudo, unit_price: 0 }, "dia")).toBeNull();
    expect(normalizarProducto({ name: "x" }, "dia")).toBeNull();
  });

  it("descarta productos sin nombre", () => {
    expect(normalizarProducto({ ...crudo, name: "" }, "dia")).toBeNull();
  });

  it("acepta precioRef/marca/foto ausentes como null", () => {
    const p = normalizarProducto(
      { name: "Pan", unit_price: 1, external_id: "p1" },
      "lidl",
    );
    expect(p).toMatchObject({
      nombre: "Pan",
      precio: 1,
      marca: null,
      precioRef: null,
      formatoRef: null,
      foto: null,
    });
    expect(p?.id).toContain("lidl");
  });
});
