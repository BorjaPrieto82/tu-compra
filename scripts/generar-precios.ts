/**
 * Genera public/precios-extra.json: precios de las cadenas que no cubre
 * EasyCompra, descargados de las APIs/web de cada cadena y normalizados al
 * mismo formato que api.php?datos=1.
 *
 * Uso:  npx tsx scripts/generar-precios.ts
 *
 * Es resiliente: si una cadena falla en un run, conserva su último snapshot del
 * fichero anterior, de modo que un bloqueo puntual no la hace desaparecer.
 * Lo ejecuta a diario una GitHub Action, pero también se puede correr a mano
 * (necesario para las cadenas cuyo cortafuegos bloquea las IP de GitHub).
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { recolectarConsum } from "../src/lib/precios/fuentes/consum";
import { recolectarBonarea } from "../src/lib/precios/fuentes/bonarea";
import { recolectarEroski, recolectarCaprabo } from "../src/lib/precios/fuentes/eroski";
import { recolectarGadis } from "../src/lib/precios/fuentes/gadis";
import type { ProductoCrudo } from "../src/lib/precios/fuentes/tipos";

type Fuente = { s: string; nombre: string; recolectar: () => Promise<ProductoCrudo[]> };
type Extra = {
  actualizado: string;
  cadenas: Record<string, { updated_at: string; count: number }>;
  productos: ProductoCrudo[];
};

const FUENTES: Fuente[] = [
  // Gadis primero: su API throttlea si se ejecuta tras raspar el resto,
  // así se refresca de forma fiable en el run diario.
  { s: "gadis", nombre: "Gadis", recolectar: recolectarGadis },
  { s: "consum", nombre: "Consum", recolectar: recolectarConsum },
  { s: "bonarea", nombre: "bonÀrea", recolectar: recolectarBonarea },
  { s: "eroski", nombre: "Eroski", recolectar: recolectarEroski },
  { s: "caprabo", nombre: "Caprabo", recolectar: recolectarCaprabo },
];

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const destino = join(raiz, "public", "precios-extra.json");

function leerPrevio(): Extra | null {
  if (!existsSync(destino)) return null;
  try {
    return JSON.parse(readFileSync(destino, "utf8")) as Extra;
  } catch {
    return null;
  }
}

async function main() {
  const previo = leerPrevio();
  const ahora = new Date().toISOString();
  const cadenas: Extra["cadenas"] = {};
  const productos: ProductoCrudo[] = [];

  for (const f of FUENTES) {
    try {
      const items = await f.recolectar();
      if (items.length === 0) throw new Error("catálogo vacío");
      cadenas[f.s] = { updated_at: ahora, count: items.length };
      productos.push(...items);
      console.log(`✓ ${f.nombre}: ${items.length} productos`);
    } catch (e) {
      const antiguos = previo?.productos.filter((p) => p.s === f.s) ?? [];
      if (antiguos.length > 0 && previo?.cadenas[f.s]) {
        cadenas[f.s] = previo.cadenas[f.s];
        productos.push(...antiguos);
        console.warn(`! ${f.nombre}: falló (${(e as Error).message}); conservo snapshot de ${cadenas[f.s].updated_at.slice(0, 10)}`);
      } else {
        console.error(`✗ ${f.nombre}: falló y no hay snapshot previo (${(e as Error).message})`);
      }
    }
  }

  const salida: Extra = { actualizado: ahora, cadenas, productos };
  writeFileSync(destino, JSON.stringify(salida));
  console.log(`\n→ ${destino}  (${productos.length} productos, ${Object.keys(cadenas).length} cadenas)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
