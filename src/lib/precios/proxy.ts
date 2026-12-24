/** Ruta del proxy PHP que sirve el catálogo (en producción, relativa). */
export const PROXY_URL = "api.php";

/** URL del proxy para descargar el catálogo completo (índice compacto). */
export function urlDatos(base: string): string {
  return `${base}?datos=1`;
}
