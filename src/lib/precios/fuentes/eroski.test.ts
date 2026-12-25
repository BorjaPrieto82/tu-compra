import { describe, expect, it } from "vitest";
import { parseCantidad, parsearPaginaEroski } from "./eroski";

describe("parseCantidad", () => {
  it("lee packs, gramos con millar, cl y docenas", () => {
    expect(parseCantidad("Leche pack 6x1 litro")).toEqual({ unidad: "l", cantidad: 6 });
    expect(parseCantidad("Harina bolsa 1.000 g")).toEqual({ unidad: "kg", cantidad: 1 });
    expect(parseCantidad("Refresco 75 cl")).toEqual({ unidad: "l", cantidad: 0.75 });
    expect(parseCantidad("Huevos docena L")).toEqual({ unidad: "ud", cantidad: 12 });
  });
  it("devuelve null si no hay cantidad legible", () => {
    expect(parseCantidad("Algo sin cantidad")).toBeNull();
  });
});

function card(metricsJson: object, extra = ""): string {
  const encoded = JSON.stringify({ event: "select_item", ecommerce: { items: [metricsJson] } })
    .replaceAll('"', "&quot;");
  return `product-item-lineal"><div data-metrics="${encoded}">${extra}</div>`;
}

describe("parsearPaginaEroski", () => {
  const opts = { id: "eroski", site: "https://supermercado.eroski.es" };

  it("usa el precio por unidad mostrado cuando está en la tarjeta", () => {
    const html =
      "<cabecera>" +
      card(
        { price: 2.5, item_name: "Plátano de Canarias", item_id: "111", item_brand: "EROSKI" },
        'quantity-text">\n  1 KILO A 1,99 €</p>',
      );
    expect(parsearPaginaEroski(html, opts)).toEqual([
      {
        s: "eroski",
        id: "eroski:111",
        name: "Plátano de Canarias",
        brand: "EROSKI",
        unit_price: 2.5,
        reference_price: 1.99,
        reference_format: "kg",
        photo_url: "https://supermercado.eroski.es/images/111.jpg",
      },
    ]);
  });

  it("deduce el precio por unidad de la cantidad del nombre y separa el formato", () => {
    const html = "<x>" + card({ price: 5, item_name: "Aceite de oliva, botella 1 l", item_id: "222" });
    const [p] = parsearPaginaEroski(html, opts);
    expect(p.name).toBe("Aceite de oliva");
    expect(p.reference_price).toBe(5);
    expect(p.reference_format).toBe("l");
    expect(p.brand).toBeUndefined();
  });

  it("descarta tarjetas sin cantidad legible ni precio por unidad", () => {
    const html = "<x>" + card({ price: 3, item_name: "Algo sin cantidad", item_id: "333" });
    expect(parsearPaginaEroski(html, opts)).toEqual([]);
  });
});
