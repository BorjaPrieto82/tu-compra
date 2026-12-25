import { describe, expect, it } from "vitest";
import { parsearConsum } from "./consum";

describe("parsearConsum", () => {
  it("normaliza un producto con precio por kg y marca", () => {
    const pagina = {
      products: [
        {
          code: "1669",
          productData: {
            name: "Rabanito Bolsa",
            description: "Rabanito Bolsa 250 Gr",
            brand: { name: "EL DULZE" },
            imageURL: "https://img/1669.jpg",
          },
          priceData: {
            unitPriceUnitType: "1 Kg",
            prices: [{ id: "PRICE", value: { centAmount: 1.3, centUnitAmount: 5.2 } }],
          },
        },
      ],
    };
    expect(parsearConsum(pagina)).toEqual([
      {
        s: "consum",
        id: "1669",
        name: "Rabanito Bolsa 250 Gr",
        brand: "EL DULZE",
        unit_price: 1.3,
        reference_price: 5.2,
        reference_format: "kg",
        photo_url: "https://img/1669.jpg",
      },
    ]);
  });

  it("convierte el precio de referencia '100 gr' a precio por kg", () => {
    const pagina = {
      products: [
        {
          code: "42",
          productData: { name: "Jamón", brand: { name: "" } },
          priceData: {
            unitPriceUnitType: "100 gr",
            prices: [{ id: "PRICE", value: { centAmount: 2.5, centUnitAmount: 0.5 } }],
          },
        },
      ],
    };
    const [p] = parsearConsum(pagina);
    expect(p.reference_price).toBe(5);
    expect(p.reference_format).toBe("kg");
    expect(p.brand).toBeUndefined();
  });

  it("prefiere el precio de oferta sobre el normal", () => {
    const pagina = {
      products: [
        {
          code: "7",
          productData: { name: "Leche" },
          priceData: {
            unitPriceUnitType: "1 L",
            prices: [
              { id: "PRICE", value: { centAmount: 1.0, centUnitAmount: 1.0 } },
              { id: "OFFER_PRICE", value: { centAmount: 0.8, centUnitAmount: 0.8 } },
            ],
          },
        },
      ],
    };
    const [p] = parsearConsum(pagina);
    expect(p.unit_price).toBe(0.8);
    expect(p.reference_format).toBe("l");
  });

  it("prefiere la foto de 'media' sobre 'imageURL' (la plana suele dar 404)", () => {
    const pagina = {
      products: [
        {
          code: "9",
          productData: { name: "Yogur", imageURL: "https://img/9.jpg" },
          media: [{ url: "https://img/9_001.jpg" }],
          priceData: { unitPriceUnitType: "1 u", prices: [{ id: "PRICE", value: { centAmount: 2 } }] },
        },
      ],
    };
    expect(parsearConsum(pagina)[0].photo_url).toBe("https://img/9_001.jpg");
  });

  it("descarta productos sin precio o sin nombre", () => {
    const pagina = {
      products: [
        { code: "1", productData: { name: "Sin precio" }, priceData: { prices: [] } },
        { code: "2", productData: { name: "" }, priceData: { prices: [{ id: "PRICE", value: { centAmount: 1 } }] } },
      ],
    };
    expect(parsearConsum(pagina)).toEqual([]);
  });
});
