"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { buscar, type Orden } from "@/lib/precios/buscar";
import { calcularCesta } from "@/lib/precios/cesta";
import { cargarCatalogo } from "@/lib/precios/cargar";
import { euros, precioRefTexto } from "@/lib/precios/formato";
import {
  NOMBRE_SUPER,
  type Catalogo,
  type Producto,
  type Super,
} from "@/lib/precios/tipos";

const COLOR_SUPER: Record<Super, string> = {
  mercadona: "#16a34a",
  carrefour: "#005bab",
  dia: "#e3262e",
  lidl: "#0050aa",
  alimerka: "#5a9e2f",
};

const LISTA_KEY = "tucompra.lista";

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
  if (!p.foto) {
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
      className="h-14 w-14 shrink-0 rounded-lg object-contain bg-white"
    />
  );
}

export default function Home() {
  const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
  const [estado, setEstado] = useState<"cargando" | "ok" | "error">("cargando");
  const [modo, setModo] = useState<"comparar" | "lista">("comparar");
  const [texto, setTexto] = useState("");
  const [consulta, setConsulta] = useState("");
  const [orden, setOrden] = useState<Orden>("precio");
  const [lista, setLista] = useState<string[]>([]);

  // Cargar catálogo una vez.
  useEffect(() => {
    let vivo = true;
    cargarCatalogo()
      .then((c) => {
        if (!vivo) return;
        setCatalogo(c);
        setEstado(c.productos.length > 0 ? "ok" : "error");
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

  const productos = catalogo?.productos ?? [];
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
        <button
          type="button"
          onClick={() => setModo("comparar")}
          className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold transition ${
            modo === "comparar"
              ? "bg-emerald-600 text-white"
              : "bg-black/5 text-foreground dark:bg-white/10"
          }`}
        >
          🔍 Comparar precios
        </button>
        <button
          type="button"
          onClick={() => setModo("lista")}
          className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold transition ${
            modo === "lista"
              ? "bg-emerald-600 text-white"
              : "bg-black/5 text-foreground dark:bg-white/10"
          }`}
        >
          🛒 Mi lista{lista.length > 0 ? ` (${lista.length})` : ""}
        </button>
      </div>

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

      {/* Pie */}
      <footer className="mt-10 border-t border-black/10 pt-4 text-xs opacity-60 dark:border-white/10">
        Precios orientativos de alimentación (Mercadona, Carrefour, Dia, Lidl y
        Alimerka), del dataset abierto EasyCompra. Pueden no estar actualizados
        al minuto ni incluir todos los productos; confirma siempre en la tienda.
        {catalogo?.actualizado && (
          <> Última actualización: {catalogo.actualizado.slice(0, 10)}.</>
        )}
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
