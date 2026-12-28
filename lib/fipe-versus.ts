/**
 * Comparador FIPE de carro contra carro (28/12/2026).
 *
 * Compara dois MODELOS (familias: "Fiat Argo" x "Hyundai HB20"), ano a ano,
 * pela faixa de preco das versoes de cada um. Sai das mesmas linhas da marca
 * que ja estao em cache (lib/fipe.ts): nao custa ida nova ao banco.
 *
 * Arquivo sem "server-only" de proposito: e so conta, e o teste importa daqui.
 */

export type LadoVersus = { marca: string; modelo: string };

export type FaixaAnoVersus = {
  ano: number;
  versoes: number;
  valorMin: number;
  valorMax: number;
};

export type FamiliaVersus = {
  nome: string;
  marca: string;
  porAno: FaixaAnoVersus[];
};

export type LinhaVersus = {
  ano: number;
  a: FaixaAnoVersus | null;
  b: FaixaAnoVersus | null;
  /**
   * Quanto o mais barato de B custa a mais (positivo) ou a menos (negativo)
   * que o mais barato de A, em reais. Nulo quando um dos dois nao tem o ano.
   */
  diferenca: number | null;
};

export type ResumoVersus = {
  linhas: LinhaVersus[];
  /** Anos em que os dois tem preco, do mais novo para o mais antigo. */
  anosEmComum: number[];
  /** Em quantos dos anos em comum cada um e o mais barato. */
  aMaisBarato: number;
  bMaisBarato: number;
};

const chave = (l: LadoVersus) => `${l.marca}/${l.modelo}`;

/** A x B e B x A sao a mesma comparacao: so a ordem alfabetica tem pagina. */
export function ordemCanonica(
  a: LadoVersus,
  b: LadoVersus,
): [LadoVersus, LadoVersus] {
  return chave(a) <= chave(b) ? [a, b] : [b, a];
}

export function mesmoLado(a: LadoVersus, b: LadoVersus): boolean {
  return chave(a) === chave(b);
}

export function enderecoVersus(a: LadoVersus, b: LadoVersus): string {
  const [x, y] = ordemCanonica(a, b);
  return `/comparar-fipe/${x.marca}/${x.modelo}/${y.marca}/${y.modelo}`;
}

export function compararFamilias(
  a: FamiliaVersus,
  b: FamiliaVersus,
): ResumoVersus {
  const deA = new Map(a.porAno.map((f) => [f.ano, f]));
  const deB = new Map(b.porAno.map((f) => [f.ano, f]));
  const anos = [...new Set([...deA.keys(), ...deB.keys()])].sort(
    (x, y) => y - x,
  );

  const linhas: LinhaVersus[] = anos.map((ano) => {
    const fa = deA.get(ano) ?? null;
    const fb = deB.get(ano) ?? null;
    return {
      ano,
      a: fa,
      b: fb,
      diferenca: fa && fb ? fb.valorMin - fa.valorMin : null,
    };
  });

  const emComum = linhas.filter((l) => l.diferenca !== null);

  return {
    linhas,
    anosEmComum: emComum.map((l) => l.ano),
    aMaisBarato: emComum.filter((l) => (l.diferenca as number) > 0).length,
    bMaisBarato: emComum.filter((l) => (l.diferenca as number) < 0).length,
  };
}

/**
 * Comparacoes que entram no sitemap e na pagina do comparador.
 *
 * Sao pares do mesmo segmento, escolhidos a mao; nao e ranking de procura
 * (nao ha dado de busca para isso). Todo slug foi conferido no sitemap em
 * 28/12/2026. Par cujo modelo sumir da FIPE e descartado na hora de montar a
 * pagina (paresSugeridosValidos), entao a lista nao gera link quebrado.
 */
export const PARES_SUGERIDOS: Array<[LadoVersus, LadoVersus]> = (
  [
    ["gm-chevrolet/onix", "hyundai/hb20"],
    ["fiat/argo", "gm-chevrolet/onix"],
    ["fiat/argo", "hyundai/hb20"],
    ["fiat/argo", "vw-volkswagen/polo"],
    ["gm-chevrolet/onix", "vw-volkswagen/polo"],
    ["hyundai/hb20", "vw-volkswagen/polo"],
    ["fiat/mobi", "renault/kwid"],
    ["peugeot/208", "vw-volkswagen/polo"],
    ["honda/civic", "toyota/corolla"],
    ["nissan/sentra", "toyota/corolla"],
    ["fiat/cronos", "vw-volkswagen/virtus"],
    ["honda/city", "toyota/yaris"],
    ["hyundai/hb20s", "nissan/versa"],
    ["hyundai/creta", "vw-volkswagen/t-cross"],
    ["gm-chevrolet/tracker", "hyundai/creta"],
    ["honda/hr-v", "hyundai/creta"],
    ["jeep/renegade", "vw-volkswagen/t-cross"],
    ["honda/hr-v", "nissan/kicks"],
    ["fiat/pulse", "vw-volkswagen/nivus"],
    ["jeep/compass", "vw-volkswagen/taos"],
    ["jeep/commander", "jeep/compass"],
    ["fiat/strada", "vw-volkswagen/saveiro"],
    ["fiat/toro", "renault/oroch"],
    ["fiat/toro", "gm-chevrolet/montana"],
    ["ford/ranger", "toyota/hilux"],
    ["gm-chevrolet/s10", "toyota/hilux"],
    ["toyota/hilux", "vw-volkswagen/amarok"],
    ["ford/ranger", "gm-chevrolet/s10"],
    ["renault/logan", "renault/sandero"],
    ["vw-volkswagen/fox", "vw-volkswagen/gol"],
  ] as const
).map(([x, y]) => {
  const lado = (s: string): LadoVersus => {
    const [marca, modelo] = s.split("/");
    return { marca, modelo };
  };
  return ordemCanonica(lado(x), lado(y));
});
