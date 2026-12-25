import type { ProductoCrudo } from "./tipos";

/**
 * Fuente de precios: bonÀrea (tienda online de Cataluña/Aragón).
 *
 * Su web carga cada categoría con una llamada de solo lectura
 * POST /es/shop/ShoppingBody?reference=<id>, que devuelve JSON con el árbol de
 * categorías (`nivells`) y los artículos (`articles`).
 */

const SITE = "https://www.bonarea-online.com";
// Alimentación, bebidas, limpieza e higiene (la tienda vende también otras cosas).
const FAMILIAS = ["13*300", "13*310", "13*320", "13*330", "13*340"];

/** La etiqueta nombra la unidad del envase, no la del precio: el valor ya es por kg/l. */
const UNIDADES: Record<string, string> = {
  kg: "kg",
  g: "kg",
  l: "l",
  cl: "l",
  ml: "l",
  u: "ud",
  d: "lavado",
  m: "m",
};

type Articulo = {
  identifier?: string;
  description?: string;
  priceToPay?: number;
  unitPrice?: string;
  isValid?: boolean;
  image?: string[];
};
type NivelBon = { identifier?: string; descripcio?: string; children?: NivelBon[] };
type RespBon = { articles?: Articulo[]; nivells?: NivelBon[] };

function decode(text: string): string {
  return text
    .replaceAll("&middot;", "·")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&")
    .trim();
}

/** "1,27 €/l" -> { unidad: "l", precio: 1.27 }. */
export function parsearPrecioUnidad(texto?: string): { unidad: string; precio: number } | null {
  const m = texto?.match(/([\d.]*\d,\d+)\s*€\s*\/\s*([a-zà-ú]+)/i);
  if (!m) return null;
  const precio = Number(m[1].replaceAll(".", "").replace(",", "."));
  const unidad = UNIDADES[m[2].toLowerCase()] ?? m[2].toLowerCase();
  return precio > 0 ? { unidad, precio } : null;
}

/** Convierte los artículos de una respuesta ShoppingBody en productos crudos. */
export function parsearBonarea(resp: RespBon): ProductoCrudo[] {
  const salida: ProductoCrudo[] = [];
  for (const a of resp.articles ?? []) {
    const ref = parsearPrecioUnidad(a.unitPrice);
    if (!a.isValid || !a.identifier || !a.description || !(Number(a.priceToPay) > 0) || !ref) continue;
    const item: ProductoCrudo = {
      s: "bonarea",
      id: a.identifier,
      name: decode(a.description),
      unit_price: a.priceToPay as number,
      reference_price: ref.precio,
      reference_format: ref.unidad,
    };
    const img = a.image?.[0];
    if (img) item.photo_url = `https://images.bonarea.com/${img}?width=175&height=175`;
    salida.push(item);
  }
  return salida;
}

function hojas(nodo: NivelBon, out: string[]): string[] {
  if (!nodo.children?.length) {
    if (nodo.identifier) out.push(nodo.identifier);
    return out;
  }
  for (const hijo of nodo.children) hojas(hijo, out);
  return out;
}

async function shoppingBody(reference: string, fetchImpl: typeof fetch): Promise<RespBon> {
  const res = await fetchImpl(`${SITE}/es/shop/ShoppingBody`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      "User-Agent": "tu-compra/1.0 (borja-prieto.com)",
    },
    body: new URLSearchParams({ reference }),
  });
  if (!res.ok || !res.headers.get("content-type")?.includes("application/json")) {
    throw new Error(`bonÀrea: respuesta no válida en ${reference}`);
  }
  return (await res.json()) as RespBon;
}

/** Recorre las familias de alimentación de bonÀrea y recoge sus artículos. */
export async function recolectarBonarea(fetchImpl: typeof fetch = fetch): Promise<ProductoCrudo[]> {
  const raiz = await shoppingBody(FAMILIAS[0], fetchImpl);
  const familias = (raiz.nivells ?? []).filter((n) => n.identifier && FAMILIAS.includes(n.identifier));
  if (familias.length === 0) throw new Error("bonÀrea: no se encontraron categorías");
  const objetivos = [...new Set(familias.flatMap((f) => hojas(f, [])))];

  const porId = new Map<string, ProductoCrudo>();
  for (const id of objetivos) {
    try {
      const resp = await shoppingBody(id, fetchImpl);
      for (const p of parsearBonarea(resp)) porId.set(p.id, p);
    } catch {
      // Saltar la categoría que falle.
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return [...porId.values()];
}
