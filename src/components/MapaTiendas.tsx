"use client";

import L from "leaflet";
import { useEffect } from "react";
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import { COLOR_SUPER, NOMBRE_SUPER } from "@/lib/precios/tipos";
import type { Punto, TiendaCercana } from "@/lib/tiendas/tipos";

const ESPANA: Punto = { lat: 40.2, lon: -3.5 };

function iconoTienda(color: string) {
  return L.divIcon({
    className: "",
    html: `<div style="width:14px;height:14px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:2px solid white;box-shadow:0 1px 3px rgba(0,0,0,.5)"></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 14],
    popupAnchor: [0, -14],
  });
}

const cacheIconos = new Map<string, L.DivIcon>();
function iconoTiendaMemo(color: string): L.DivIcon {
  let ic = cacheIconos.get(color);
  if (!ic) {
    ic = iconoTienda(color);
    cacheIconos.set(color, ic);
  }
  return ic;
}

const iconoUsuario = L.divIcon({
  className: "",
  html: `<div style="width:16px;height:16px;border-radius:50%;background:#2563eb;border:3px solid white;box-shadow:0 0 0 2px #2563eb"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

function AjustarVista({
  centro,
  radioKm,
}: {
  centro: Punto | null;
  radioKm: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (centro) {
      const bounds = L.latLng(centro.lat, centro.lon).toBounds(radioKm * 1000 * 2);
      map.fitBounds(bounds.pad(0.05));
    }
    const t = setTimeout(() => {
      try {
        map.invalidateSize();
      } catch {}
    }, 100);
    return () => clearTimeout(t);
  }, [centro, radioKm, map]);
  return null;
}

function ClicMapa({ onPick }: { onPick?: (p: Punto) => void }) {
  useMapEvents({
    click(e) {
      onPick?.({ lat: e.latlng.lat, lon: e.latlng.lng });
    },
  });
  return null;
}

export function MapaTiendas({
  centro = null,
  radioKm = 5,
  tiendas,
  onPick,
}: {
  centro?: Punto | null;
  radioKm?: number;
  tiendas: TiendaCercana[];
  onPick?: (p: Punto) => void;
}) {
  return (
    <MapContainer
      center={[centro?.lat ?? ESPANA.lat, centro?.lon ?? ESPANA.lon]}
      zoom={centro ? 13 : 6}
      className="absolute inset-0 h-full w-full"
    >
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      />
      {centro && (
        <>
          <Circle
            center={[centro.lat, centro.lon]}
            radius={radioKm * 1000}
            pathOptions={{ color: "#2563eb", weight: 1, fillOpacity: 0.05 }}
          />
          <Marker position={[centro.lat, centro.lon]} icon={iconoUsuario}>
            <Popup>Tu ubicación</Popup>
          </Marker>
        </>
      )}
      {tiendas.map((t, i) => (
        <Marker
          key={`${t.super}-${t.lat}-${t.lon}-${i}`}
          position={[t.lat, t.lon]}
          icon={iconoTiendaMemo(COLOR_SUPER[t.super])}
        >
          <Popup>
            <strong>{NOMBRE_SUPER[t.super]}</strong>
            {t.nombre ? <> — {t.nombre}</> : null}
            <br />
            {t.distanciaKm < 1
              ? `${Math.round(t.distanciaKm * 1000)} m`
              : `${t.distanciaKm.toFixed(1)} km`}
          </Popup>
        </Marker>
      ))}
      <ClicMapa onPick={onPick} />
      <AjustarVista centro={centro} radioKm={radioKm} />
    </MapContainer>
  );
}
