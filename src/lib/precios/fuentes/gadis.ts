import type { ProductoCrudo } from "./tipos";

type FetchImpl = typeof fetch;

/** Tienda de surtido por defecto (precios nacionales de referencia). */
const STORE_ID = "891d5c1e-a7a0-4287-9ea3-30c5703a4f63";
const API = "https://catalog.gadisline.com/api/v3/catalog/products/search";

/** Secciones de alimentación (categoría de nivel 1); el resto se descarta. */
const SECCIONES = new Set([
  "Alimentación",
  "Bodega y bebidas",
  "Congelado",
  "Frescos",
  "Lácteos",
]);

/** El sufijo nombra la unidad del precio de referencia. */
const SUFIJOS: Record<string, string> = { "el litro": "l", "el kilo": "kg" };

type Trad = { language: string; value: string };
type GadisProd = {
  id?: string;
  product_code?: number | string;
  commercial_description?: Trad[];
  price?: number;
  price_kilo_litre?: number;
  price_kilo_litre_suffix?: Trad[] | null;
  categories?: Array<{ descriptions_translate?: Trad[]; level?: number }>;
  image?: { image?: string; image_thumbnails?: string } | null;
  brand_description?: string;
};

function es(arr?: Trad[] | null): string | undefined {
  return arr?.find((t) => t.language === "ES")?.value;
}

/** Convierte una página de la API de Gadis en productos crudos de alimentación. */
export function parsearGadis(pagina: { elements?: GadisProd[] }): ProductoCrudo[] {
  const out: ProductoCrudo[] = [];
  for (const p of pagina.elements ?? []) {
    const name = es(p.commercial_description);
    const precio = p.price;
    if (!name || typeof precio !== "number" || precio <= 0) continue;

    const nivel1 = p.categories?.find((c) => c.level === 1);
    const seccion = es(nivel1?.descriptions_translate);
    if (!seccion || !SECCIONES.has(seccion)) continue;

    const sufijo = es(p.price_kilo_litre_suffix);
    const formato = sufijo ? SUFIJOS[sufijo.toLowerCase()] : undefined;
    const refValido = formato && typeof p.price_kilo_litre === "number" && p.price_kilo_litre > 0;
    const foto = p.image?.image_thumbnails || p.image?.image;

    out.push({
      s: "gadis",
      id: String(p.product_code ?? p.id),
      name,
      brand: p.brand_description || undefined,
      unit_price: precio,
      reference_price: refValido ? p.price_kilo_litre : undefined,
      reference_format: refValido ? formato : undefined,
      photo_url: foto || undefined,
    });
  }
  return out;
}

/**
 * Recolecta el catálogo de alimentación de Gadis paginando la API (POST con
 * header store-id y cuerpo vacío, orden por relevancia). Deduplica por id.
 */
export async function recolectarGadis(fetchImpl: FetchImpl = fetch): Promise<ProductoCrudo[]> {
  const porPagina = 100;
  const productos: ProductoCrudo[] = [];
  const vistos = new Set<string>();
  let pagina = 0;
  let totalPaginas = 1;

  while (pagina < totalPaginas && pagina < 300) {
    const url =
      `${API}?page_number=${pagina}&rows_per_page=${porPagina}` +
      `&keep_request=false&order_field=relevance&sort_type=asc`;
    let data: { page?: { total_pages?: number }; elements?: GadisProd[] };
    try {
      const resp = await fetchImpl(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "store-id": STORE_ID,
          Origin: "https://www.gadisline.com",
        },
        body: "{}",
      });
      if (!resp.ok) break;
      data = await resp.json();
    } catch {
      break;
    }
    totalPaginas = data.page?.total_pages ?? pagina + 1;
    for (const prod of parsearGadis(data)) {
      if (!vistos.has(prod.id)) {
        vistos.add(prod.id);
        productos.push(prod);
      }
    }
    pagina++;
  }
  return productos;
}
