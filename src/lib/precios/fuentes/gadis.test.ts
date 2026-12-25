import { describe, it, expect } from "vitest";
import { parsearGadis } from "./gadis";

const pagina = {
  page: { number: 0, total_pages: 1, total_elements: 5 },
  elements: [
    {
      id: "85d39ba0-f46b-449e-94a6-2213e66d18a1",
      commercial_description: [{ language: "ES", value: "Leche entera RAM brik 1 l" }],
      product_code: 7301618,
      price: 1.06,
      price_kilo_litre: 1.06,
      price_kilo_litre_suffix: [{ language: "ES", value: "el litro" }],
      categories: [
        { descriptions_translate: [{ language: "ES", value: "Lácteos" }], level: 1 },
        { descriptions_translate: [{ language: "ES", value: "Leche entera" }], level: 3 },
      ],
      image: {
        image: "https://storage.gadisline.com/catalog/full",
        image_thumbnails: "https://storage.gadisline.com/catalog/thumb",
      },
      brand_description: "RAM",
    },
    {
      product_code: 111,
      commercial_description: [{ language: "ES", value: "Queso curado al corte" }],
      price: 9.5,
      price_kilo_litre: 12.9,
      price_kilo_litre_suffix: [{ language: "ES", value: "el kilo" }],
      categories: [{ descriptions_translate: [{ language: "ES", value: "Frescos" }], level: 1 }],
      image: { image: "https://storage.gadisline.com/catalog/queso" },
      brand_description: "",
    },
    {
      product_code: 222,
      commercial_description: [{ language: "ES", value: "Bolsa GADIS reciclada" }],
      price: 0.15,
      price_kilo_litre: 0.15,
      price_kilo_litre_suffix: null,
      categories: [{ descriptions_translate: [{ language: "ES", value: "Hogar" }], level: 1 }],
    },
    {
      product_code: 333,
      commercial_description: [{ language: "ES", value: "Producto sin precio" }],
      price: 0,
      categories: [{ descriptions_translate: [{ language: "ES", value: "Alimentación" }], level: 1 }],
    },
    {
      product_code: 444,
      commercial_description: [{ language: "ES", value: "Galletas María paquete" }],
      price: 1.2,
      price_kilo_litre: 0,
      price_kilo_litre_suffix: null,
      categories: [{ descriptions_translate: [{ language: "ES", value: "Alimentación" }], level: 1 }],
      image: { image: "https://storage.gadisline.com/catalog/galletas" },
      brand_description: "IFA ELIGES",
    },
  ],
};

describe("parsearGadis", () => {
  it("mapea un producto de alimentación con precio por litro", () => {
    const [p] = parsearGadis(pagina);
    expect(p).toEqual({
      s: "gadis",
      id: "7301618",
      name: "Leche entera RAM brik 1 l",
      brand: "RAM",
      unit_price: 1.06,
      reference_price: 1.06,
      reference_format: "l",
      photo_url: "https://storage.gadisline.com/catalog/thumb",
    });
  });

  it("convierte 'el kilo' en kg y marca vacía en sin marca; usa image si no hay thumbnail", () => {
    const queso = parsearGadis(pagina).find((p) => p.id === "111");
    expect(queso?.reference_format).toBe("kg");
    expect(queso?.reference_price).toBe(12.9);
    expect(queso?.brand).toBeUndefined();
    expect(queso?.photo_url).toBe("https://storage.gadisline.com/catalog/queso");
  });

  it("descarta productos que no son de alimentación (p. ej. Hogar)", () => {
    expect(parsearGadis(pagina).some((p) => p.id === "222")).toBe(false);
  });

  it("descarta productos sin precio válido", () => {
    expect(parsearGadis(pagina).some((p) => p.id === "333")).toBe(false);
  });

  it("incluye alimentación sin precio por unidad, sin reference_format", () => {
    const g = parsearGadis(pagina).find((p) => p.id === "444");
    expect(g).toBeDefined();
    expect(g?.reference_format).toBeUndefined();
    expect(g?.reference_price).toBeUndefined();
  });
});
