import { describe, expect, it } from "vitest";
import { parsearBonarea } from "./bonarea";

describe("parsearBonarea", () => {
  it("normaliza un artículo con precio por litro y foto", () => {
    const resp = {
      articles: [
        {
          identifier: "13*0160",
          description: "Leche sin lactosa entera paq. de 6 brics",
          priceToPay: 7.62,
          unitPrice: "1,27 €/l",
          measurementUnit: "6 l",
          isValid: true,
          image: ["P13_0160_1.png"],
        },
      ],
    };
    expect(parsearBonarea(resp)).toEqual([
      {
        s: "bonarea",
        id: "13*0160",
        name: "Leche sin lactosa entera paq. de 6 brics",
        unit_price: 7.62,
        reference_price: 1.27,
        reference_format: "l",
        photo_url: "https://images.bonarea.com/P13_0160_1.png?width=175&height=175",
      },
    ]);
  });

  it("mapea €/kg y decodifica entidades del nombre", () => {
    const resp = {
      articles: [
        {
          identifier: "13*3060",
          description: "Yogur natural 4 u&middot; de 125 g",
          priceToPay: 0.95,
          unitPrice: "1,90 €/kg",
          isValid: true,
          image: [],
        },
      ],
    };
    const [p] = parsearBonarea(resp);
    expect(p.name).toBe("Yogur natural 4 u· de 125 g");
    expect(p.reference_price).toBe(1.9);
    expect(p.reference_format).toBe("kg");
    expect(p.photo_url).toBeUndefined();
  });

  it("descarta artículos no válidos o sin precio", () => {
    const resp = {
      articles: [
        { identifier: "a", description: "No válido", priceToPay: 2, unitPrice: "1,0 €/u", isValid: false },
        { identifier: "b", description: "Sin precio", priceToPay: 0, unitPrice: "1,0 €/u", isValid: true },
        { identifier: "c", description: "Sin unitPrice", priceToPay: 2, isValid: true },
      ],
    };
    expect(parsearBonarea(resp)).toEqual([]);
  });
});
