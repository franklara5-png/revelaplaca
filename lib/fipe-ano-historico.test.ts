import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ getDb: () => ({}) }));

import {
  ANO_ZERO_KM,
  anoDoSlug,
  calcularVariacoesMensais,
  slugAnoFipe,
} from "./fipe";
import { linhasDeHistorico } from "./fipe-import";
import { mesDaReferencia, rotuloDoMes } from "./fipe-referencia";

describe("endereco do ano", () => {
  it("vai e volta", () => {
    expect(slugAnoFipe(2020)).toBe("2020");
    expect(slugAnoFipe(ANO_ZERO_KM)).toBe("0-km");
    expect(anoDoSlug("2020")).toBe(2020);
    expect(anoDoSlug("0-km")).toBe(ANO_ZERO_KM);
  });

  it("recusa o que nao e ano", () => {
    for (const ruim of ["32000", "20", "abcd", "2020a", "1899", ""]) {
      expect(anoDoSlug(ruim)).toBeNull();
    }
  });
});

describe("mes de referencia", () => {
  it("le os formatos que a FIPE ja mandou", () => {
    expect(mesDaReferencia("novembro de 2026")).toBe("2026-11");
    expect(mesDaReferencia("outubro/2026")).toBe("2026-10");
    expect(mesDaReferencia("março de 2027 ")).toBe("2027-03");
    expect(mesDaReferencia("Janeiro de 2027")).toBe("2027-01");
  });

  it("devolve null para texto que nao e mes", () => {
    expect(mesDaReferencia(null)).toBeNull();
    expect(mesDaReferencia("")).toBeNull();
    expect(mesDaReferencia("smarch de 2026")).toBeNull();
  });

  it("escreve o mes por extenso", () => {
    expect(rotuloDoMes("2027-03")).toBe("março de 2027");
  });
});

describe("linhasDeHistorico", () => {
  const base = {
    codigo: "001-1", marca: "Fiat", modelo: "Argo", ano: 2020,
    combustivel: "Flex", slugMarca: "fiat", slugModelo: "argo",
  };

  it("pula linha sem valor ou sem mes e nao repete chave", () => {
    const linhas = linhasDeHistorico([
      { ...base, valor: "50000", referencia: "novembro de 2026" },
      { ...base, valor: "51000", referencia: "novembro de 2026" },
      { ...base, ano: 2021, valor: null, referencia: "novembro de 2026" },
      { ...base, ano: 2022, valor: "60000", referencia: null },
    ]);
    expect(linhas).toEqual([
      { codigo: "001-1", ano: 2020, combustivel: "Flex", mes: "2026-11", valor: "51000" },
    ]);
  });
});

describe("calcularVariacoesMensais", () => {
  const preco = { codigo: "001-1", ano: 2020, combustivel: "Flex" };

  it("compara o mes mais antigo com o mais novo", () => {
    const v = calcularVariacoesMensais([preco], [
      { ...preco, mes: "2026-12", valor: 52000 },
      { ...preco, mes: "2026-10", valor: 50000 },
      { ...preco, mes: "2026-11", valor: 51000 },
    ]);
    expect(v).toHaveLength(1);
    expect(v[0].mesDe).toBe("outubro de 2026");
    expect(v[0].mesPara).toBe("dezembro de 2026");
    expect(v[0].variacaoPercentual).toBeCloseTo(4, 5);
  });

  it("nao mostra nada com um mes so", () => {
    expect(
      calcularVariacoesMensais([preco], [{ ...preco, mes: "2026-12", valor: 52000 }]),
    ).toEqual([]);
  });
});
