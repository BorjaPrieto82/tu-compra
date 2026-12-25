import type { ProductoCrudo } from "./tipos";

/**
 * Fuente de precios: Eroski y Caprabo (mismo grupo y misma web). Se raspa el
 * HTML del supermercado online: cada tarjeta lleva un JSON `select_item` con
 * nombre, precio, id y marca. El precio por kg/l se toma de la tarjeta si lo
 * muestra; si no, se deduce de la cantidad del nombre.
 */

const SECCIONES = ["alimentacion", "frescos", "dulces-y-desayuno", "bebidas", "congelados"];

// --- Cantidad a partir del nombre ("pack 6x1 litro", "bolsa 1.000 g"…) ---
const UNIDADES_CANT: Record<string, { unidad: string; factor: number }> = {
  kg: { unidad: "kg", factor: 1 },
  kilo: { unidad: "kg", factor: 1 },
  kilos: { unidad: "kg", factor: 1 },
  g: { unidad: "kg", factor: 0.001 },
  gr: { unidad: "kg", factor: 0.001 },
  grs: { unidad: "kg", factor: 0.001 },
  gramos: { unidad: "kg", factor: 0.001 },
  l: { unidad: "l", factor: 1 },
  lt: { unidad: "l", factor: 1 },
  litro: { unidad: "l", factor: 1 },
  litros: { unidad: "l", factor: 1 },
  cl: { unidad: "l", factor: 0.01 },
  ml: { unidad: "l", factor: 0.001 },
  ud: { unidad: "ud", factor: 1 },
  uds: { unidad: "ud", factor: 1 },
  unidad: { unidad: "ud", factor: 1 },
  unidades: { unidad: "ud", factor: 1 },
};

const NUMERO = String.raw`\d{1,3}(?:\.\d{3})+(?!\d)|\d+(?:[.,]\d+)?`;
const UNIDAD = Object.keys(UNIDADES_CANT)
  .sort((a, b) => b.length - a.length)
  .join("|");
const CANTIDAD = new RegExp(String.raw`(?:(\d+)\s*x\s*)?(${NUMERO})\s*(${UNIDAD})\b`, "gi");

function aNumero(texto: string): number {
  return Number(/^\d{1,3}(\.\d{3})+$/.test(texto) ? texto.replaceAll(".", "") : texto.replace(",", "."));
}

/** Lee la cantidad del envase a partir del texto; null si no hay ninguna legible. */
export function parseCantidad(texto: string): { unidad: string; cantidad: number } | null {
  const bajo = texto.toLowerCase();
  const matches = [...bajo.matchAll(CANTIDAD)];
  if (matches.length === 0 && /\bdocena\b/.test(bajo)) return { unidad: "ud", cantidad: 12 };
  if (matches.length === 0) return null;
  const [, packs, size, unitName] = matches.at(-1)!;
  const { unidad, factor } = UNIDADES_CANT[unitName];
  const cantidad = Number(packs ?? 1) * aNumero(size) * factor;
  return cantidad > 0 ? { unidad, cantidad } : null;
}

// --- Parseo de página ---
const UNID_MOSTRADA: Record<string, string> = { KILO: "kg", LITRO: "l", UNIDAD: "ud" };

function decode(texto: string): string {
  return texto
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

function redondear(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** Precio por unidad mostrado en la tarjeta: "1 KILO A 16,15 €". */
function precioMostrado(card: string): { unidad: string; precio: number } | null {
  const m = card.match(/quantity-text">\s*1 (KILO|LITRO|UNIDAD) A\s+([\d.]*\d,\d+)\s*€/);
  if (!m) return null;
  return { unidad: UNID_MOSTRADA[m[1]], precio: Number(m[2].replaceAll(".", "").replace(",", ".")) };
}

type ItemEroski = { price?: number; item_name?: string; item_id?: string; item_brand?: string };

/** Convierte una página de categoría (HTML) en productos crudos. */
export function parsearPaginaEroski(html: string, opts: { id: string; site: string }): ProductoCrudo[] {
  const porId = new Map<string, ProductoCrudo>();
  for (const card of html.split("product-item-lineal").slice(1)) {
    const m = card.match(/data-metrics="([^"]*select_item[^"]*)"/);
    if (!m) continue;
    let item: ItemEroski | undefined;
    try {
      item = JSON.parse(decode(m[1])).ecommerce?.items?.[0];
    } catch {
      continue;
    }
    if (!item?.item_id || !item.item_name || !(Number(item.price) > 0)) continue;

    const mostrado = precioMostrado(card);
    let ref = mostrado;
    if (!ref) {
      const q = parseCantidad(item.item_name);
      if (q) ref = { unidad: q.unidad, precio: redondear((item.price as number) / q.cantidad) };
    }
    if (!ref) continue;

    const full = item.item_name.trim();
    const coma = full.lastIndexOf(", ");
    const nombre = coma > 0 ? full.slice(0, coma) : full;
    const prod: ProductoCrudo = {
      s: opts.id,
      id: `${opts.id}:${item.item_id}`,
      name: nombre,
      unit_price: item.price as number,
      reference_price: ref.precio,
      reference_format: ref.unidad,
      photo_url: `${opts.site}/images/${item.item_id}.jpg`,
    };
    if (item.item_brand) prod.brand = item.item_brand;
    porId.set(item.item_id, prod);
  }
  return [...porId.values()];
}

// --- Descarga ---
async function pedir(url: string, fetchImpl: typeof fetch): Promise<string> {
  const res = await fetchImpl(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; tu-compra/1.0; +https://borja-prieto.com)" },
  });
  if (!res.ok) throw new Error(`${res.status} en ${url}`);
  return res.text();
}

function subcategorias(html: string): string[] {
  const paths = new Set<string>();
  for (const [, path] of html.matchAll(/href="[^"]*?(\/es\/supermercado\/[^"]+)"/g)) {
    const parts = path.split("/").filter(Boolean).slice(2);
    if (parts.length !== 2) continue;
    const seccion = parts[0].replace(/^\d+-/, "");
    if (SECCIONES.includes(seccion)) paths.add(path);
  }
  return [...paths];
}

async function recolectar(
  opts: { id: string; site: string },
  fetchImpl: typeof fetch,
): Promise<ProductoCrudo[]> {
  const menu = subcategorias(await pedir(`${opts.site}/es/`, fetchImpl));
  if (menu.length === 0) throw new Error(`${opts.id}: no se encontraron categorías`);
  const porId = new Map<string, ProductoCrudo>();
  for (const path of menu) {
    for (let page = 0; ; page++) {
      let items: ProductoCrudo[];
      try {
        items = parsearPaginaEroski(await pedir(`${opts.site}${path}?pageNumber=${page}`, fetchImpl), opts);
      } catch {
        break;
      }
      if (items.length === 0) break;
      for (const p of items) porId.set(p.id, p);
      await new Promise((r) => setTimeout(r, 300));
    }
  }
  return [...porId.values()];
}

export function recolectarEroski(fetchImpl: typeof fetch = fetch): Promise<ProductoCrudo[]> {
  return recolectar({ id: "eroski", site: "https://supermercado.eroski.es" }, fetchImpl);
}

export function recolectarCaprabo(fetchImpl: typeof fetch = fetch): Promise<ProductoCrudo[]> {
  return recolectar({ id: "caprabo", site: "https://www.capraboacasa.com" }, fetchImpl);
}
