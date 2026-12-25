import { describe, expect, it, vi } from "vitest";
import { cargarExtra, fusionarCatalogo } from "./extra";
import type { Catalogo } from "./tipos";

function respuesta(body: unknown, ok = true): Response {
  return { ok, json: async () => body } as Response;
}

const EXTRA = {
  actualizado: "2026-12-25T08:00:00.000Z",
  cadenas: { consum: { updated_at: "2026-12-25T08:00:00.000Z", count: 1 } },
  productos: [
    { s: "consum", id: "1", name: "Leche", unit_price: 1.29, reference_price: 1.29, reference_format: "l" },
  ],
};

describe("cargarExtra", () => {
  it("descarga y normaliza los productos de las cadenas extra", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(respuesta(EXTRA));
    const r = await cargarExtra({ urls: ["remoto"], fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(r.productos).toHaveLength(1);
    expect(r.productos[0]).toMatchObject({ super: "consum", nombre: "Leche", precio: 1.29 });
    expect(r.cadenas.consum.count).toBe(1);
  });

  it("usa la segunda URL si la primera falla", async () => {
    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(new Error("sin red"))
      .mockResolvedValueOnce(respuesta(EXTRA));
    const r = await cargarExtra({ urls: ["remoto", "local"], fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(r.productos).toHaveLength(1);
  });

  it("devuelve vacío sin lanzar si todas las URLs fallan", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(respuesta({}, false));
    const r = await cargarExtra({ urls: ["a", "b"], fetchImpl: fetchImpl as unknown as typeof fetch });
    expect(r).toEqual({ productos: [], cadenas: {} });
  });
});

describe("fusionarCatalogo", () => {
  const base: Catalogo = {
    productos: [
      { id: "mercadona:1", super: "mercadona", nombre: "Leche", marca: null, precio: 1.2, precioRef: 1.2, formatoRef: "l", foto: null },
    ],
    actualizado: "2026-12-24T00:00:00.000Z",
    frescura: { mercadona: true },
  };
  const extra = {
    productos: [
      { id: "consum:1", super: "consum" as const, nombre: "Leche", marca: null, precio: 1.29, precioRef: 1.29, formatoRef: "l", foto: null },
    ],
    cadenas: { consum: { updated_at: "2026-12-25T08:00:00.000Z", count: 1 } },
  };

  it("junta los productos y conserva la fecha de la base", () => {
    const r = fusionarCatalogo(base, extra, new Date("2026-12-25T10:00:00.000Z"));
    expect(r.productos).toHaveLength(2);
    expect(r.actualizado).toBe("2026-12-24T00:00:00.000Z");
    expect(r.frescura.mercadona).toBe(true);
  });

  it("marca fresca una cadena actualizada hace menos de 48 h", () => {
    const r = fusionarCatalogo(base, extra, new Date("2026-12-25T10:00:00.000Z"));
    expect(r.frescura.consum).toBe(true);
  });

  it("marca no fresca una cadena con snapshot viejo", () => {
    const r = fusionarCatalogo(base, extra, new Date("2026-12-28T10:00:00.000Z"));
    expect(r.frescura.consum).toBe(false);
  });
});
