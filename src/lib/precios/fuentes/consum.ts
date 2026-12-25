import type { ProductoCrudo } from "./tipos";

/**
 * Fuente de precios: Consum (API interna de tienda.consum.es).
 *
 * `parsearConsum` es puro: convierte una página del catálogo en productos
 * crudos. `recolectarConsum` recorre el catálogo paginado y los junta.
 */

const API = "https://tienda.consum.es/api/rest/V1.0";
const PAGINA = 100;

/** Formato de precio por unidad -> unidad de referencia y factor a kg/l. */
const UNIDADES: Record<string, { unidad: string; factor: number }> = {
  "1 kg": { unidad: "kg", factor: 1 },
  "100 gr": { unidad: "kg", factor: 10 },
  "1 l": { unidad: "l", factor: 1 },
  "100 ml": { unidad: "l", factor: 10 },
  "1 u": { unidad: "ud", factor: 1 },
  "1 dc": { unidad: "ud", factor: 1 / 12 },
};

type Precio = { id?: string; value?: { centAmount?: number; centUnitAmount?: number } };
type ProductoConsum = {
  code?: string | number;
  productData?: {
    name?: string;
    description?: string;
    brand?: { name?: string };
    imageURL?: string;
  };
  media?: Array<{ url?: string }>;
  priceData?: { unitPriceUnitType?: string; prices?: Precio[] };
};

function redondear(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** Convierte una página del catálogo de Consum en productos crudos. */
export function parsearConsum(pagina: { products?: ProductoConsum[] }): ProductoCrudo[] {
  const salida: ProductoCrudo[] = [];
  for (const p of pagina.products ?? []) {
    const precios = p.priceData?.prices ?? [];
    const precio =
      precios.find((x) => x.id === "OFFER_PRICE") ?? precios.find((x) => x.id === "PRICE") ?? precios[0];
    const unitPrice = precio?.value?.centAmount;
    const nombre = p.productData?.description || p.productData?.name;
    if (!nombre || typeof unitPrice !== "number" || unitPrice <= 0) continue;

    const formato = (p.priceData?.unitPriceUnitType ?? "").toLowerCase();
    const u = UNIDADES[formato] ?? { unidad: formato.replace(/^1 /, "") || "ud", factor: 1 };
    const refCrudo = precio?.value?.centUnitAmount;

    const item: ProductoCrudo = {
      s: "consum",
      id: String(p.code ?? nombre),
      name: nombre,
      unit_price: unitPrice,
    };
    const marca = p.productData?.brand?.name?.trim();
    if (marca) item.brand = marca;
    if (typeof refCrudo === "number") {
      item.reference_price = redondear(refCrudo * u.factor);
      item.reference_format = u.unidad;
    }
    const foto = p.media?.[0]?.url || p.productData?.imageURL;
    if (foto) item.photo_url = foto;
    salida.push(item);
  }
  return salida;
}

/** Descarga el catálogo completo de Consum, página a página. */
export async function recolectarConsum(fetchImpl: typeof fetch = fetch): Promise<ProductoCrudo[]> {
  const productos: ProductoCrudo[] = [];
  for (let offset = 0, hayMas = true; hayMas; offset += PAGINA) {
    const resp = await fetchImpl(`${API}/catalog/product?limit=${PAGINA}&offset=${offset}`, {
      headers: { "User-Agent": "tu-compra/1.0 (borja-prieto.com)" },
    });
    if (!resp.ok) break;
    const pagina = (await resp.json()) as { products?: ProductoConsum[]; hasMore?: boolean };
    productos.push(...parsearConsum(pagina));
    hayMas = Boolean(pagina.hasMore) && (pagina.products?.length ?? 0) > 0;
    await new Promise((r) => setTimeout(r, 200));
  }
  return productos;
}
