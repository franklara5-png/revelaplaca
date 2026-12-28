import { describe, expect, it } from "vitest";
import {
  PARES_SUGERIDOS,
  compararFamilias,
  enderecoVersus,
  mesmoLado,
  ordemCanonica,
} from "./fipe-versus";

const faixa = (ano: number, min: number, max = min) => ({
  ano,
  versoes: 2,
  valorMin: min,
  valorMax: max,
});

describe("ordem da comparacao", () => {
  const argo = { marca: "fiat", modelo: "argo" };
  const hb20 = { marca: "hyundai", modelo: "hb20" };

  it("A x B e B x A dao o mesmo endereco", () => {
    expect(enderecoVersus(argo, hb20)).toBe(enderecoVersus(hb20, argo));
    expect(enderecoVersus(hb20, argo)).toBe(
      "/comparar-fipe/fiat/argo/hyundai/hb20",
    );
  });

  it("ordena pela marca e depois pelo modelo", () => {
    expect(ordemCanonica(hb20, argo)).toEqual([argo, hb20]);
    const mobi = { marca: "fiat", modelo: "mobi" };
    expect(ordemCanonica(mobi, argo)).toEqual([argo, mobi]);
  });

  it("reconhece o mesmo carro dos dois lados", () => {
    expect(mesmoLado(argo, { ...argo })).toBe(true);
    expect(mesmoLado(argo, hb20)).toBe(false);
  });
});

describe("compararFamilias", () => {
  const a = {
    nome: "Argo",
    marca: "Fiat",
    porAno: [faixa(2022, 70_000, 90_000), faixa(2021, 60_000), faixa(2020, 55_000)],
  };
  const b = {
    nome: "HB20",
    marca: "Hyundai",
    porAno: [faixa(2023, 80_000), faixa(2022, 65_000), faixa(2021, 62_000)],
  };

  it("junta os anos dos dois, do mais novo para o mais antigo", () => {
    const r = compararFamilias(a, b);
    expect(r.linhas.map((l) => l.ano)).toEqual([2023, 2022, 2021, 2020]);
    expect(r.anosEmComum).toEqual([2022, 2021]);
  });

  it("a diferenca e do mais barato de B contra o mais barato de A", () => {
    const r = compararFamilias(a, b);
    const de = (ano: number) => r.linhas.find((l) => l.ano === ano)!;
    expect(de(2022).diferenca).toBe(-5_000);
    expect(de(2021).diferenca).toBe(2_000);
  });

  it("ano que so um dos dois tem fica sem diferenca", () => {
    const r = compararFamilias(a, b);
    expect(r.linhas.find((l) => l.ano === 2023)).toMatchObject({
      a: null,
      diferenca: null,
    });
    expect(r.linhas.find((l) => l.ano === 2020)).toMatchObject({
      b: null,
      diferenca: null,
    });
  });

  it("conta em quantos anos cada um e o mais barato", () => {
    const r = compararFamilias(a, b);
    expect(r.aMaisBarato).toBe(1);
    expect(r.bMaisBarato).toBe(1);
  });

  it("sem ano em comum nao inventa comparacao", () => {
    const r = compararFamilias(
      { ...a, porAno: [faixa(2010, 20_000)] },
      { ...b, porAno: [faixa(2024, 90_000)] },
    );
    expect(r.anosEmComum).toEqual([]);
    expect(r.aMaisBarato + r.bMaisBarato).toBe(0);
  });
});

describe("pares sugeridos", () => {
  it("nao repete par e nunca compara um carro com ele mesmo", () => {
    const enderecos = PARES_SUGERIDOS.map(([x, y]) => enderecoVersus(x, y));
    expect(new Set(enderecos).size).toBe(enderecos.length);
    for (const [x, y] of PARES_SUGERIDOS) expect(mesmoLado(x, y)).toBe(false);
  });
});
