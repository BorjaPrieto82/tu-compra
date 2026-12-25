import { describe, expect, it, vi } from "vitest";
import { cargarTiendas } from "./cargar";

describe("cargarTiendas", () => {
  it("lee el formato reducido del proxy ({tiendas})", async () => {
    const resp = {
      tiendas: [
        { s: "mercadona", lat: 40.4, lon: -3.7, n: "Mercadona Sol" },
        { s: "lidl", lat: 40.5, lon: -3.6 },
        { s: "otro", lat: 1, lon: 1 }, // cadena desconocida -> fuera
      ],
    };
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, json: async () => resp });
    const t = await cargarTiendas({ url: "tiendas.json", fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(String(fetchImpl.mock.calls[0][0])).toContain("tiendas.json");
    expect(t).toHaveLength(2);
    expect(t[0]).toEqual({ super: "mercadona", nombre: "Mercadona Sol", lat: 40.4, lon: -3.7 });
    expect(t[1]).toMatchObject({ super: "lidl", nombre: null });
  });

  it("también acepta el formato crudo de Overpass ({elements})", async () => {
    const resp = {
      elements: [
        { type: "node", lat: 40.4, lon: -3.7, tags: { brand: "Carrefour" } },
      ],
    };
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, json: async () => resp });
    const t = await cargarTiendas({ url: "tiendas.json", fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ super: "carrefour", lat: 40.4, lon: -3.7 });
  });

  it("devuelve [] si no hay datos usables", async () => {
    const fetchImpl = vi.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    const t = await cargarTiendas({ url: "tiendas.json", fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(t).toEqual([]);
  });
});
