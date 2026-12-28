import { describe, expect, it } from "vitest";
import { lerNumeroBr, simularFinanciamento } from "./financiamento";

describe("simularFinanciamento", () => {
  it("calcula a parcela pela Tabela Price", () => {
    // 10.000 a 1% a.m. em 12x: parcela classica de 888,49.
    const r = simularFinanciamento({ valor: 12000, entrada: 2000, jurosMes: 1, parcelas: 12 });
    expect(r).toMatchObject({
      ok: true,
      financiado: 10000,
      parcela: 888.49,
      totalParcelas: 10661.88,
      totalJuros: 661.88,
      totalPago: 12661.88,
      jurosAno: 12.68,
    });
  });

  it("sem juros divide em partes iguais", () => {
    const r = simularFinanciamento({ valor: 12000, entrada: 0, jurosMes: 0, parcelas: 12 });
    expect(r).toMatchObject({ ok: true, parcela: 1000, totalJuros: 0, jurosAno: 0 });
  });

  it("recusa entrada que cobre o preco", () => {
    const r = simularFinanciamento({ valor: 10000, entrada: 10000, jurosMes: 1, parcelas: 12 });
    expect(r.ok).toBe(false);
  });

  it("recusa parcelas e juros fora da faixa", () => {
    const base = { valor: 10000, entrada: 0, jurosMes: 1, parcelas: 12 };
    expect(simularFinanciamento({ ...base, parcelas: 0 }).ok).toBe(false);
    expect(simularFinanciamento({ ...base, parcelas: 97 }).ok).toBe(false);
    expect(simularFinanciamento({ ...base, parcelas: 12.5 }).ok).toBe(false);
    expect(simularFinanciamento({ ...base, jurosMes: -1 }).ok).toBe(false);
    expect(simularFinanciamento({ ...base, jurosMes: 16 }).ok).toBe(false);
    expect(simularFinanciamento({ ...base, valor: Number.NaN }).ok).toBe(false);
  });
});

describe("lerNumeroBr", () => {
  it("entende o jeito brasileiro de escrever", () => {
    expect(lerNumeroBr("45.900,50")).toBe(45900.5);
    expect(lerNumeroBr("45.900")).toBe(45900);
    expect(lerNumeroBr("R$ 1.245.900")).toBe(1245900);
    expect(lerNumeroBr("45900")).toBe(45900);
    expect(lerNumeroBr("1,9")).toBe(1.9);
    expect(lerNumeroBr("1.9")).toBe(1.9);
  });

  it("vazio nao e zero", () => {
    expect(lerNumeroBr("")).toBeNaN();
    expect(lerNumeroBr("abc")).toBeNaN();
  });
});
