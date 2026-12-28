/**
 * Simulador de financiamento de veiculo (27/12/2026).
 *
 * Tabela Price: parcela fixa, juros compostos ao mes. E a conta que banco e
 * financeira usam no credito direto ao consumidor. Nao entra IOF, tarifa de
 * cadastro, seguro nem registro de contrato: o custo real (CET) do contrato
 * fica acima do que sai daqui, e a tela avisa isso.
 */
export type EntradaFinanciamento = {
  /** Preco do veiculo, em reais. */
  valor: number;
  /** Entrada, em reais. */
  entrada: number;
  /** Juros ao mes, em porcento (1,9 = 1,9% a.m.). */
  jurosMes: number;
  /** Numero de parcelas. */
  parcelas: number;
};

export type ResultadoFinanciamento =
  | {
      ok: true;
      financiado: number;
      parcela: number;
      totalParcelas: number;
      totalJuros: number;
      totalPago: number;
      jurosAno: number;
    }
  | { ok: false; motivo: string };

export const PARCELAS_MAX = 96;
export const JUROS_MES_MAX = 15;

const centavos = (n: number) => Math.round(n * 100) / 100;

export function simularFinanciamento(e: EntradaFinanciamento): ResultadoFinanciamento {
  const { valor, entrada, jurosMes, parcelas } = e;
  if (![valor, entrada, jurosMes, parcelas].every(Number.isFinite)) {
    return { ok: false, motivo: "Preencha os quatro campos com números." };
  }
  if (valor <= 0) return { ok: false, motivo: "Informe o preço do veículo." };
  if (entrada < 0) return { ok: false, motivo: "A entrada não pode ser negativa." };
  if (entrada >= valor) {
    return { ok: false, motivo: "A entrada cobre o preço inteiro: não há o que financiar." };
  }
  if (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > PARCELAS_MAX) {
    return { ok: false, motivo: `Escolha de 1 a ${PARCELAS_MAX} parcelas.` };
  }
  if (jurosMes < 0 || jurosMes > JUROS_MES_MAX) {
    return { ok: false, motivo: `Informe juros entre 0 e ${JUROS_MES_MAX}% ao mês.` };
  }

  const financiado = valor - entrada;
  const i = jurosMes / 100;
  const parcela =
    i === 0 ? financiado / parcelas : (financiado * i) / (1 - (1 + i) ** -parcelas);
  const parcelaArredondada = centavos(parcela);
  const totalParcelas = centavos(parcelaArredondada * parcelas);

  return {
    ok: true,
    financiado: centavos(financiado),
    parcela: parcelaArredondada,
    totalParcelas,
    totalJuros: centavos(totalParcelas - financiado),
    totalPago: centavos(totalParcelas + entrada),
    jurosAno: Math.round(((1 + i) ** 12 - 1) * 10000) / 100,
  };
}

/** "45.900,50", "45900" e "R$ 45.900" viram numero; vazio vira NaN. */
export function lerNumeroBr(texto: string): number {
  const limpo = texto.replace(/[^\d,.]/g, "");
  if (!limpo) return Number.NaN;
  // Com virgula, ponto e separador de milhar. Sem virgula, um ponto seguido de
  // exatamente 3 digitos tambem e milhar ("45.900"); senao e decimal ("1.9").
  const normal = limpo.includes(",")
    ? limpo.replace(/\./g, "").replace(",", ".")
    : /^\d{1,3}(\.\d{3})+$/.test(limpo)
      ? limpo.replace(/\./g, "")
      : limpo;
  return Number(normal);
}
