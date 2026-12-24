import { describe, expect, it, vi } from "vitest";
import { cargarCatalogo } from "./cargar";

describe("cargarCatalogo", () => {
  it("normaliza los productos y recoge fecha y frescura", async () => {
    const respuesta = {
      actualizado: "2026-12-24T13:23:22+00:00",
      frescura: { mercadona: true, carrefour: false },
      productos: [
        {
          s: "mercadona",
          name: "Leche entera Hacendado",
          brand: "Hacendado",
          unit_price: 0.9,
          reference_price: 0.9,
          reference_format: "l",
          photo_url: "https://x/l.jpg",
          id: "m1",
        },
        { s: "carrefour", name: "Sin precio", unit_price: null },
      ],
    };
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => respuesta,
    });

    const cat = await cargarCatalogo({
      base: "api.php",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(String(fetchImpl.mock.calls[0][0])).toContain("datos=1");
    expect(cat.actualizado).toBe("2026-12-24T13:23:22+00:00");
    expect(cat.frescura).toEqual({ mercadona: true, carrefour: false });
    // El producto sin precio se descarta.
    expect(cat.productos).toHaveLength(1);
    expect(cat.productos[0]).toMatchObject({
      super: "mercadona",
      nombre: "Leche entera Hacendado",
      precio: 0.9,
      formatoRef: "l",
    });
  });

  it("devuelve catálogo vacío si la respuesta no trae productos", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });
    const cat = await cargarCatalogo({
      base: "api.php",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(cat.productos).toEqual([]);
  });
});
