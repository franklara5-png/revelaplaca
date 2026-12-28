import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ getDb: () => ({}) }));

import { normalizarCodigoFipe, slugFamiliaDe } from "./fipe";

describe("slugFamiliaDe", () => {
  it("usa a primeira palavra da versao", () => {
    expect(slugFamiliaDe("ARGO DRIVE 1.0 6V Flex")).toBe("argo");
    expect(slugFamiliaDe("Palio Weekend Adventure 1.8 8V")).toBe("palio");
    expect(slugFamiliaDe("C-20 Custom De Luxe CD 4.1")).toBe("c-20");
  });

  it("junta ARGO e Argo na mesma familia", () => {
    expect(slugFamiliaDe("Argo 1.0")).toBe(slugFamiliaDe("ARGO TREKKING 1.3"));
  });

  it("mantem as duas palavras quando a primeira nao e nome de carro", () => {
    expect(slugFamiliaDe("Grand Siena ATTRAC. 1.4 EVO F.Flex 8V")).toBe("grand-siena");
    expect(slugFamiliaDe("Santa Fe/GLS 3.3 V6 4X4 Tiptronic")).toBe("santa-fe");
    expect(slugFamiliaDe("Santa Fe GLS 2.7 V6 4x4TipTronic")).toBe("santa-fe");
    expect(slugFamiliaDe("Land Cruiser Prado 3.0 Diesel")).toBe("land-cruiser");
  });
});

describe("normalizarCodigoFipe", () => {
  it("aceita com e sem traco", () => {
    expect(normalizarCodigoFipe("001267-0")).toBe("001267-0");
    expect(normalizarCodigoFipe("0012670")).toBe("001267-0");
    expect(normalizarCodigoFipe(" 001267-0 ")).toBe("001267-0");
  });

  it("recusa o que nao tem 7 digitos", () => {
    expect(normalizarCodigoFipe("")).toBeNull();
    expect(normalizarCodigoFipe(null)).toBeNull();
    expect(normalizarCodigoFipe("12345")).toBeNull();
    expect(normalizarCodigoFipe("ARGO")).toBeNull();
  });
});
