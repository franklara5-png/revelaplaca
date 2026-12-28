import { describe, expect, it } from "vitest";
import { desenhoDaCapa, sementeDoSlug, TONS_CAPA } from "./capa";
import { BLOG_CATEGORIES } from "./types";

describe("capa dos posts", () => {
  it("o mesmo post tem sempre a mesma capa", () => {
    expect(desenhoDaCapa("tabela-fipe-como-funciona")).toEqual(
      desenhoDaCapa("tabela-fipe-como-funciona"),
    );
    expect(sementeDoSlug("a")).toBe(sementeDoSlug("a"));
  });

  it("posts diferentes nao saem todos iguais", () => {
    const slugs = [
      "como-consultar-placa-gratis",
      "gravame-o-que-e-como-consultar",
      "placa-clonada-como-identificar",
      "crlv-digital-como-emitir",
      "como-pagar-ipva-atrasado",
    ];
    const desenhos = new Set(slugs.map((s) => JSON.stringify(desenhoDaCapa(s))));
    expect(desenhos.size).toBe(slugs.length);
  });

  it("o desenho fica dentro da grade", () => {
    for (const slug of ["x", "um-slug-bem-comprido-para-testar-os-limites", ""]) {
      const d = desenhoDaCapa(slug);
      expect(d.giro).toBeGreaterThanOrEqual(-10);
      expect(d.giro).toBeLessThanOrEqual(10);
      expect(d.circulos).toHaveLength(3);
      for (const c of d.circulos) {
        expect(c.cx).toBeGreaterThanOrEqual(0);
        expect(c.cx).toBeLessThanOrEqual(320);
        expect(c.cy).toBeGreaterThanOrEqual(0);
        expect(c.cy).toBeLessThanOrEqual(180);
        expect(c.r).toBeGreaterThanOrEqual(40);
        expect(c.r).toBeLessThanOrEqual(110);
      }
    }
  });

  it("toda categoria tem tom", () => {
    for (const c of BLOG_CATEGORIES) expect(TONS_CAPA[c]).toBeDefined();
  });
});
