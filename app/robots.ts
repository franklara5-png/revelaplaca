import type { MetadataRoute } from "next";
import { PRODUCTION_SITE_URL } from "@/lib/site-url";

/**
 * Robô de busca do Baidu (China). Em 19/10/2026 lia os sites todo dia com uns 20
 * IPs novos (faixa 116.179.x, Shanxi) e nenhum cliente vem da China: só inflava
 * as visitas. O Baidu obedece robots.txt.
 */
const BAIDU = {
  userAgent: ["Baiduspider", "Baiduspider-render", "Baiduspider-image"],
  disallow: "/",
};

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/admin",
          "/admin/",
          "/checkout/",
          "/relatorio/",
          "/painel",
          "/painel/",
          "/login",
        ],
      },
      BAIDU,
    ],
    // Sempre apex de produção — não depende de env de preview.
    sitemap: `${PRODUCTION_SITE_URL}/sitemap.xml`,
  };
}
