"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { buscar, type Orden } from "@/lib/precios/buscar";
import { calcularCesta } from "@/lib/precios/cesta";
import { cargarCatalogo } from "@/lib/precios/cargar";
import { cargarExtra, fusionarCatalogo } from "@/lib/precios/extra";
import { euros, precioRefTexto } from "@/lib/precios/formato";
import {
  COLOR_SUPER,
  NOMBRE_SUPER,
  type Catalogo,
  type Producto,
  type Super,
} from "@/lib/precios/tipos";
import { cargarTiendas } from "@/lib/tiendas/cargar";
import { cadenasCercanas, tiendasCercanas } from "@/lib/tiendas/geo";
import type { Punto, Tienda } from "@/lib/tiendas/tipos";

const MapaTiendas = dynamic(
  () => import("@/components/MapaTiendas").then((m) => m.MapaTiendas),
  { ssr: false },
);

const LISTA_KEY = "tucompra.lista";
const UBIC_KEY = "tucompra.ubicacion";

function BadgeSuper({ sup }: { sup: Super }) {
  return (
    <span
      className="inline-block rounded-full px-2 py-0.5 text-xs font-semibold text-white"
      style={{ backgroundColor: COLOR_SUPER[sup] }}
    >
      {NOMBRE_SUPER[sup]}
    </span>
  );
}

function Foto({ p }: { p: Producto }) {
  const [error, setError] = useState(false);
  useEffect(() => setError(false), [p.foto]);
  if (!p.foto || error) {
    return (
      <div className="h-14 w-14 shrink-0 rounded-lg bg-black/5 dark:bg-white/10" />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={p.foto}
      alt=""
      loading="lazy"
      onError={() => setError(true)}
      className="h-14 w-14 shrink-0 rounded-lg object-contain bg-white"
    />
  );
}

export default function Home() {
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
  const [estado, setEstado] = useState<"cargando" | "ok" | "error">("cargando");
  const [modo, setModo] = useState<"comparar" | "lista" | "cerca">("comparar");
  const [texto, setTexto] = useState("");
  const [consulta, setConsulta] = useState("");
  const [orden, setOrden] = useState<Orden>("precio");
  const [lista, setLista] = useState<string[]>([]);
  const [ubicacion, setUbicacion] = useState<Punto | null>(null);
  const [tiendas, setTiendas] = useState<Tienda[]>([]);
  const [radioKm, setRadioKm] = useState(5);
  const [soloCerca, setSoloCerca] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  // Cargar catálogo una vez: EasyCompra (proxy) + cadenas extra, en paralelo.
  useEffect(() => {
    let vivo = true;
    Promise.allSettled([cargarCatalogo(), cargarExtra()])
      .then(([b, e]) => {
        if (!vivo) return;
        const base =
          b.status === "fulfilled"
            ? b.value
            : { productos: [], actualizado: null, frescura: {} };
        const extra =
          e.status === "fulfilled" ? e.value : { productos: [], cadenas: {} };
        const cat = fusionarCatalogo(base, extra);
        setCatalogo(cat);
        setEstado(cat.productos.length > 0 ? "ok" : "error");
      })
      .catch(() => vivo && setEstado("error"));
    return () => {
      vivo = false;
    };
  }, []);

  // Lista persistente.
  useEffect(() => {
    try {
      const g = localStorage.getItem(LISTA_KEY);
      if (g) setLista(JSON.parse(g));
    } catch {}
  }, []);
  const guardarLista = useCallback((l: string[]) => {
    setLista(l);
    try {
      localStorage.setItem(LISTA_KEY, JSON.stringify(l));
    } catch {}
  }, []);
  const anadir = useCallback(
    (t: string) => {
      const term = t.trim();
      if (!term) return;
      setLista((prev) => {
        if (prev.some((x) => x.toLowerCase() === term.toLowerCase())) return prev;
        const l = [...prev, term];
        try {
          localStorage.setItem(LISTA_KEY, JSON.stringify(l));
        } catch {}
        return l;
      });
    },
    [],
  );
  const quitar = useCallback(
    (t: string) => guardarLista(lista.filter((x) => x !== t)),
    [lista, guardarLista],
  );

  // Ubicación persistente.
  useEffect(() => {
    try {
      const g = localStorage.getItem(UBIC_KEY);
      if (g) setUbicacion(JSON.parse(g));
    } catch {}
  }, []);
  const fijarUbicacion = useCallback((p: Punto | null) => {
    setUbicacion(p);
    setGeoError(null);
    try {
      if (p) localStorage.setItem(UBIC_KEY, JSON.stringify(p));
      else localStorage.removeItem(UBIC_KEY);
    } catch {}
  }, []);
  const usarGPS = useCallback(() => {
    if (!navigator.geolocation) {
      setGeoError("Tu navegador no permite geolocalización.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        fijarUbicacion({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () =>
        setGeoError(
          "No hemos podido obtener tu ubicación. Toca el mapa para marcarla.",
        ),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }, [fijarUbicacion]);

  // Cargar las tiendas una sola vez, cuando se marca ubicación.
  useEffect(() => {
    if (!ubicacion || tiendas.length > 0) return;
    let vivo = true;
    cargarTiendas()
      .then((t) => vivo && setTiendas(t))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [ubicacion, tiendas.length]);

  const tiendasCerca = useMemo(
    () => (ubicacion ? tiendasCercanas(tiendas, ubicacion, radioKm) : []),
    [tiendas, ubicacion, radioKm],
  );
  const cadenasCerca = useMemo(
    () =>
      ubicacion
        ? cadenasCercanas(tiendas, ubicacion, radioKm)
        : new Set<Super>(),
    [tiendas, ubicacion, radioKm],
  );
  const hayFiltroCerca =
    soloCerca && ubicacion !== null && cadenasCerca.size > 0;

  const todos = catalogo?.productos ?? [];
  const productos = useMemo(
    () =>
      hayFiltroCerca ? todos.filter((p) => cadenasCerca.has(p.super)) : todos,
    [todos, hayFiltroCerca, cadenasCerca],
  );
  const resultados = useMemo(
    () => (consulta ? buscar(productos, consulta, orden).slice(0, 60) : []),
    [productos, consulta, orden],
  );
  const cesta = useMemo(
    () => calcularCesta(productos, lista),
    [productos, lista],
  );

  const lanzar = () => setConsulta(texto.trim());

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 pb-16">
      {/* Cabecera */}
      <header className="-mx-4 mb-4 bg-gradient-to-br from-emerald-500 to-green-600 px-6 py-6 text-white sm:rounded-b-3xl">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold">Tu Compra</h1>
            <p className="mt-1 text-sm text-white/90">
              Compara precios entre supermercados y encuentra dónde te sale más
              barata la compra.
            </p>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {/* Pestañas */}
      <div className="mb-4 flex gap-2">
        {(
          [
            ["comparar", "🔍 Comparar"],
            ["lista", `🛒 Mi lista${lista.length > 0 ? ` (${lista.length})` : ""}`],
            ["cerca", "📍 Cerca"],
          ] as const
        ).map(([m, etiqueta]) => (
          <button
            key={m}
            type="button"
            onClick={() => setModo(m)}
            className={`flex-1 rounded-full px-3 py-2 text-sm font-semibold transition ${
              modo === m
                ? "bg-emerald-600 text-white"
                : "bg-black/5 text-foreground dark:bg-white/10"
            }`}
          >
            {etiqueta}
          </button>
        ))}
      </div>

      {estado === "ok" && modo !== "cerca" && ubicacion && (
        <label className="mb-3 flex cursor-pointer items-center gap-2 rounded-xl bg-black/5 px-3 py-2 text-sm dark:bg-white/10">
          <input
            type="checkbox"
            checked={soloCerca}
            onChange={(e) => setSoloCerca(e.target.checked)}
            className="h-4 w-4 accent-emerald-600"
          />
          <span>
            Solo súper cerca de mí
            {cadenasCerca.size > 0
              ? `: ${[...cadenasCerca].map((s) => NOMBRE_SUPER[s]).join(", ")}`
              : tiendas.length === 0
                ? " (cargando tiendas…)"
                : " (ninguno en el radio)"}
          </span>
        </label>
      )}

      {estado === "cargando" && (
        <p className="py-10 text-center text-sm opacity-70">
          Cargando precios…
        </p>
      )}
      {estado === "error" && (
        <p className="py-10 text-center text-sm text-red-600">
          No hemos podido cargar los precios ahora mismo. Inténtalo de nuevo en
          un rato.
        </p>
      )}

      {estado === "ok" && modo === "comparar" && (
        <section>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              lanzar();
            }}
            className="flex gap-2"
          >
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Busca un producto (p. ej. yogur griego)"
              className="w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-foreground outline-none focus:border-emerald-500 dark:border-white/15 dark:bg-white/5"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white"
            >
              Buscar
            </button>
          </form>

          {consulta && (
            <div className="mt-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-sm opacity-70">
                  {resultados.length > 0
                    ? `${resultados.length} resultados para «${consulta}»`
                    : `Sin resultados para «${consulta}»`}
                </p>
                {resultados.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      anadir(consulta);
                      setModo("lista");
                    }}
                    className="shrink-0 rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200"
                  >
                    ➕ Añadir a mi lista
                  </button>
                )}
              </div>

              {resultados.length > 0 && (
                <div className="mb-3 flex items-center gap-2 text-xs">
                  <span className="opacity-60">Ordenar por:</span>
                  <div className="inline-flex overflow-hidden rounded-full border border-black/10 dark:border-white/15">
                    <button
                      type="button"
                      onClick={() => setOrden("precio")}
                      className={`px-3 py-1 font-medium ${
                        orden === "precio"
                          ? "bg-emerald-600 text-white"
                          : "bg-transparent"
                      }`}
                    >
                      Precio
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrden("precioRef")}
                      className={`px-3 py-1 font-medium ${
                        orden === "precioRef"
                          ? "bg-emerald-600 text-white"
                          : "bg-transparent"
                      }`}
                    >
                      Precio por kilo/litro
                    </button>
                  </div>
                </div>
              )}

              <ul className="space-y-2">
                {resultados.map((p, i) => (
                  <li
                    key={p.id}
                    className={`flex items-center gap-3 rounded-xl border p-3 ${
                      i === 0
                        ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-900/20"
                        : "border-black/10 dark:border-white/10"
                    }`}
                  >
                    <Foto p={p} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <BadgeSuper sup={p.super} />
                        {i === 0 && (
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            {orden === "precioRef" ? "Mejor por medida" : "Más barato"}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-sm font-medium">
                        {p.nombre}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      {orden === "precioRef" && precioRefTexto(p) ? (
                        <>
                          <p className="text-lg font-bold">{precioRefTexto(p)}</p>
                          <p className="text-xs opacity-60">{euros(p.precio)}</p>
                        </>
                      ) : (
                        <>
                          <p className="text-lg font-bold">{euros(p.precio)}</p>
                          {precioRefTexto(p) && (
                            <p className="text-xs opacity-60">
                              {precioRefTexto(p)}
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {estado === "ok" && modo === "lista" && (
        <section>
          <AnadirLista onAnadir={anadir} />

          {lista.length === 0 ? (
            <p className="py-8 text-center text-sm opacity-70">
              Tu lista está vacía. Añade productos aquí o desde «Comparar
              precios», y te diremos en qué supermercado sale más barata.
            </p>
          ) : (
            <>
              <div className="mb-4 mt-3 flex flex-wrap gap-2">
                {lista.map((t) => (
                  <span
                    key={t}
                    className="inline-flex items-center gap-1 rounded-full bg-black/5 px-3 py-1 text-sm dark:bg-white/10"
                  >
                    {t}
                    <button
                      type="button"
                      onClick={() => quitar(t)}
                      aria-label={`Quitar ${t}`}
                      className="ml-0.5 text-foreground/50 hover:text-red-600"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>

              <h2 className="mb-2 text-sm font-semibold opacity-70">
                Dónde sale más barata tu lista
              </h2>
              <ul className="space-y-2">
                {cesta.totales.map((t, i) => (
                  <li
                    key={t.super}
                    className={`flex items-center justify-between rounded-xl border p-3 ${
                      i === 0
                        ? "border-emerald-400 bg-emerald-50 dark:bg-emerald-900/20"
                        : "border-black/10 dark:border-white/10"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <BadgeSuper sup={t.super} />
                        {i === 0 && t.faltan.length === 0 && (
                          <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                            Más barata aquí
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs opacity-60">
                        {t.encontrados} de {lista.length} productos
                        {t.faltan.length > 0 && ` · faltan: ${t.faltan.join(", ")}`}
                      </p>
                    </div>
                    <p className="text-lg font-bold">{euros(t.total)}</p>
                  </li>
                ))}
              </ul>

              <h2 className="mb-2 mt-6 text-sm font-semibold opacity-70">
                Detalle por producto
              </h2>
              <div className="space-y-4">
                {cesta.lineas.map((l) => (
                  <div key={l.termino}>
                    <p className="mb-1 text-sm font-medium">{l.termino}</p>
                    <ul className="space-y-1">
                      {Object.values(l.porSuper)
                        .sort((a, b) => a.precio - b.precio)
                        .map((p) => (
                          <li
                            key={p.id}
                            className="flex items-center justify-between gap-2 text-sm"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <BadgeSuper sup={p.super} />
                              <span className="truncate opacity-80">
                                {p.nombre}
                              </span>
                            </span>
                            <span className="shrink-0 font-semibold">
                              {euros(p.precio)}
                            </span>
                          </li>
                        ))}
                    </ul>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      )}

      {estado === "ok" && modo === "cerca" && (
        <section>
          <div className="mb-2 flex gap-2">
            <button
              type="button"
              onClick={usarGPS}
              className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white"
            >
              📍 Usar mi ubicación
            </button>
            {ubicacion && (
              <button
                type="button"
                onClick={() => fijarUbicacion(null)}
                className="rounded-xl bg-black/5 px-4 py-2.5 text-sm font-medium dark:bg-white/10"
              >
                Quitar
              </button>
            )}
          </div>
          {geoError && (
            <p className="mb-2 text-sm text-red-600">{geoError}</p>
          )}
          <p className="mb-2 text-xs opacity-60">
            {ubicacion
              ? "Toca el mapa para mover tu ubicación."
              : "Pulsa el botón o toca el mapa para marcar dónde estás."}
          </p>

          <div className="relative h-80 w-full overflow-hidden rounded-xl border border-black/10 dark:border-white/10">
            <MapaTiendas
              centro={ubicacion}
              radioKm={radioKm}
              tiendas={tiendasCerca}
              onPick={fijarUbicacion}
            />
          </div>

          {ubicacion && (
            <>
              <div className="mt-3 flex items-center gap-2 text-sm">
                <span className="opacity-60">Radio:</span>
                {[1, 3, 5, 10].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRadioKm(r)}
                    className={`rounded-full px-3 py-1 font-medium ${
                      radioKm === r
                        ? "bg-emerald-600 text-white"
                        : "bg-black/5 dark:bg-white/10"
                    }`}
                  >
                    {r} km
                  </button>
                ))}
              </div>

              <h2 className="mb-2 mt-5 text-sm font-semibold opacity-70">
                {tiendas.length === 0
                  ? "Cargando tiendas…"
                  : `Tiendas a menos de ${radioKm} km (${tiendasCerca.length})`}
              </h2>
              <ul className="space-y-1">
                {tiendasCerca.slice(0, 50).map((t, i) => (
                  <li
                    key={`${t.super}-${t.lat}-${t.lon}-${i}`}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <BadgeSuper sup={t.super} />
                      <span className="truncate opacity-80">
                        {t.nombre || NOMBRE_SUPER[t.super]}
                      </span>
                    </span>
                    <span className="shrink-0 font-medium opacity-70">
                      {t.distanciaKm < 1
                        ? `${Math.round(t.distanciaKm * 1000)} m`
                        : `${t.distanciaKm.toFixed(1)} km`}
                    </span>
                  </li>
                ))}
              </ul>
              {tiendas.length > 0 && tiendasCerca.length === 0 && (
                <p className="text-sm opacity-70">
                  No hay tiendas de estas cadenas en {radioKm} km. Prueba a
                  ampliar el radio.
                </p>
              )}
            </>
          )}
        </section>
      )}

      {/* Pie */}
      <footer className="mt-10 border-t border-black/10 pt-4 text-xs opacity-60 dark:border-white/10">
        Precios orientativos de alimentación de Mercadona, Carrefour, Dia, Lidl
        y Alimerka (dataset abierto EasyCompra) y de Consum, Eroski, Caprabo,
        bonÀrea y Gadis (webs de cada cadena). Solo aparecen las cadenas que
        publican sus precios de forma abierta; las que no los hacen públicos no
        se pueden mostrar. Son precios de referencia a nivel nacional, sin
        ofertas ni promociones puntuales. Pueden no estar actualizados al minuto
        ni incluir todos los productos; confirma siempre en la tienda.
        {catalogo?.actualizado && (
          <> Última actualización: {catalogo.actualizado.slice(0, 10)}.</>
        )}
        <br />
        Mapa y ubicaciones de tiendas:{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          className="underline"
        >
          © OpenStreetMap
        </a>
        .
      </footer>
    </main>
  );
}

function AnadirLista({ onAnadir }: { onAnadir: (t: string) => void }) {
  const [v, setV] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onAnadir(v);
        setV("");
      }}
      className="flex gap-2"
    >
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder="Añade un producto (p. ej. leche entera)"
        className="w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-foreground outline-none focus:border-emerald-500 dark:border-white/15 dark:bg-white/5"
      />
      <button
        type="submit"
        className="rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white"
      >
        Añadir
      </button>
    </form>
  );
}
