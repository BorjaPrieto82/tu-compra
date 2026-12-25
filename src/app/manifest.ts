import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tu Compra",
    short_name: "Tu Compra",
    description:
      "Compara el precio de un producto entre Mercadona, Carrefour, Dia, Lidl, Alimerka, Consum, Eroski, Caprabo y bonÀrea, y descubre en qué supermercado te sale más barata la compra.",
    start_url: ".",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#16a34a",
    lang: "es",
    icons: [
      {
        src: "icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
