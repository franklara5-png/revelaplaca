import type { BlogCategory } from "./types";

/**
 * Capa dos posts (28/12/2026).
 *
 * Os 27 posts nao tinham imagem nenhuma: a listagem do blog era uma parede de
 * texto. A capa e desenhada em SVG no proprio HTML (components/blog/capa-post):
 * nao ha arquivo de imagem para baixar, entao nao pesa no carregamento nem
 * desloca a pagina.
 *
 * Aqui fica so a parte que e conta: o tom de cada categoria e a variacao do
 * desenho, tirada do slug para o mesmo post ter sempre a mesma capa.
 */

export type TomCapa = {
  /** Cores do degrade, da mais clara para a mais escura. */
  de: string;
  ate: string;
  /** Cor do icone e dos detalhes sobre o fundo. */
  detalhe: string;
};

// Todos na mesma familia de verde-azulado da marca (#0D545D), mudando o
// matiz por categoria: da para bater o olho e separar os assuntos.
export const TONS_CAPA: Record<BlogCategory, TomCapa> = {
  guias: { de: "#148A96", ate: "#0D545D", detalhe: "#DBEFF2" },
  "compra-venda": { de: "#1F8A70", ate: "#0C4F45", detalhe: "#DDF3EC" },
  fipe: { de: "#2F7FB8", ate: "#123F66", detalhe: "#DCEBF7" },
  documentacao: { de: "#5B6FB5", ate: "#27306B", detalhe: "#E2E6F7" },
  seguranca: { de: "#B4692A", ate: "#5E3312", detalhe: "#F8E8D8" },
};

/** Numero estavel a partir do slug (FNV-1a de 32 bits). */
export function sementeDoSlug(slug: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < slug.length; i++) {
    h ^= slug.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export type DesenhoCapa = {
  /** Inclinacao do icone, em graus (de -10 a 10). */
  giro: number;
  /** Circulos de fundo: centro e raio, na grade de 320 x 180. */
  circulos: Array<{ cx: number; cy: number; r: number }>;
  /** Icone do lado esquerdo ou direito. */
  lado: "esquerda" | "direita";
};

export function desenhoDaCapa(slug: string): DesenhoCapa {
  let s = sementeDoSlug(slug);
  // Gerador pequeno (xorshift) para tirar varios numeros da mesma semente.
  const proximo = () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0xffffffff;
  };

  const lado = proximo() < 0.5 ? "esquerda" : "direita";
  const giro = Math.round(proximo() * 20 - 10);
  const circulos = Array.from({ length: 3 }, () => ({
    cx: Math.round(proximo() * 320),
    cy: Math.round(proximo() * 180),
    r: Math.round(40 + proximo() * 70),
  }));

  return { giro, circulos, lado };
}
