import "server-only";

import { getCache } from "@vercel/functions";
import { and, asc, desc, eq, isNotNull, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { fipeModelos, veiculos } from "@/db/schema";
import { rotuloDoMes } from "@/lib/fipe-referencia";
import { PARES_SUGERIDOS, enderecoVersus } from "@/lib/fipe-versus";
import { slugify } from "@/lib/slug";

export const FIPE_REVALIDATE_SECONDS = 86_400;

export type FipeMarca = {
  slugMarca: string;
  marca: string;
  totalModelos: number;
};

export type FipeModelo = {
  slugModelo: string;
  modelo: string;
  totalAnos: number;
};

export type FipeRegistro = typeof fipeModelos.$inferSelect;

function dbOk() {
  return Boolean(process.env.DATABASE_URL);
}

/**
 * Cache da FIPE por marca (08/11/2026).
 *
 * As ~10 mil páginas de modelo são geradas na primeira visita (ISR). O Google
 * abre páginas novas o dia todo e cada geração ia ao Neon: o banco ficou
 * acordado 66% do tempo em novembro (projeção 122 de 100 CU-h no plano grátis,
 * site fora por volta de 25/11). Agora cada marca é lida UMA vez (todas as
 * linhas) e fica 7 dias no Runtime Cache da Vercel, compartilhado entre as
 * funções; todas as leituras abaixo saem dessas linhas. A FIPE muda uma vez
 * por mês. Para forçar releitura depois de importar, trocar VERSAO_CACHE.
 */
const VERSAO_CACHE = "v1";
const TTL_CACHE_S = 7 * 24 * 3600;
const naVercel = Boolean(process.env.VERCEL) && process.env.NODE_ENV !== "test";
const memoria = new Map<string, { ate: number; valor: unknown }>();
const cacheFipe = () => getCache({ namespace: "fipe" });

async function lembrar<T>(
  chave: string,
  buscar: () => Promise<T>,
  vazio: (valor: T) => boolean,
): Promise<T> {
  const k = `${VERSAO_CACHE}:${chave}`;
  const local = memoria.get(k);
  if (local && local.ate > Date.now()) return local.valor as T;
  if (naVercel) {
    try {
      const guardado = await cacheFipe().get(k);
      if (guardado != null) {
        memoria.set(k, { ate: Date.now() + 3600_000, valor: guardado });
        return guardado as T;
      }
    } catch {
      // cache fora: vai ao banco, como antes
    }
  }
  const valor = await buscar();
  // Slug inexistente não é guardado: não deixa robô encher a memória com lixo.
  if (!vazio(valor)) {
    memoria.set(k, { ate: Date.now() + 3600_000, valor });
    if (naVercel) {
      await cacheFipe()
        .set(k, valor, { ttl: TTL_CACHE_S, name: `fipe-${chave}` })
        .catch(() => {});
    }
  }
  return valor;
}

/** Todas as linhas da marca, do ano mais novo para o mais antigo. */
function linhasDaMarca(slugMarca: string): Promise<FipeRegistro[]> {
  return lembrar(
    `marca:${slugMarca}`,
    () =>
      getDb()
        .select()
        .from(fipeModelos)
        .where(eq(fipeModelos.slugMarca, slugMarca))
        .orderBy(desc(fipeModelos.ano)),
    (linhas) => linhas.length === 0,
  );
}

const menor = (a: string, b: string) => (b < a ? b : a);

export async function listarMarcas(): Promise<FipeMarca[]> {
  if (!dbOk()) return [];

  return lembrar(
    "marcas",
    () =>
      getDb()
        .select({
          slugMarca: fipeModelos.slugMarca,
          marca: sql<string>`min(${fipeModelos.marca})`,
          totalModelos: sql<number>`count(distinct ${fipeModelos.slugModelo})::int`,
        })
        .from(fipeModelos)
        .groupBy(fipeModelos.slugMarca)
        .orderBy(asc(sql`min(${fipeModelos.marca})`)),
    (marcas) => marcas.length === 0,
  );
}

export async function buscarMarca(slugMarca: string): Promise<FipeMarca | null> {
  if (!dbOk()) return null;

  const linhas = await linhasDaMarca(slugMarca);
  if (!linhas.length) return null;
  return {
    slugMarca,
    marca: linhas.map((l) => l.marca).reduce(menor),
    totalModelos: new Set(linhas.map((l) => l.slugModelo)).size,
  };
}

export async function listarModelosPorMarca(
  slugMarca: string,
): Promise<FipeModelo[]> {
  if (!dbOk()) return [];

  const porModelo = new Map<string, FipeModelo>();
  for (const l of await linhasDaMarca(slugMarca)) {
    const atual = porModelo.get(l.slugModelo);
    if (atual) {
      atual.modelo = menor(atual.modelo, l.modelo);
      atual.totalAnos += 1;
    } else {
      porModelo.set(l.slugModelo, { slugModelo: l.slugModelo, modelo: l.modelo, totalAnos: 1 });
    }
  }
  return [...porModelo.values()].sort((a, b) => (a.modelo < b.modelo ? -1 : a.modelo > b.modelo ? 1 : 0));
}

export type DestaqueMarca = {
  modelo: string;
  slugModelo: string;
  ano: number;
  valor: number;
};

export type ResumoMarca = {
  totalModelos: number;
  totalRegistros: number;
  anoMin: number | null;
  anoMax: number | null;
  valorMin: number;
  valorMax: number;
  referencia: string | null;
  maisBarato: DestaqueMarca | null;
  maisCaro: DestaqueMarca | null;
};

/**
 * Retrato da marca a partir das proprias linhas importadas.
 *
 * Mesma razao de calcularEstatisticasModelo: sem isto cada uma das ~107
 * paginas de marca teria como conteudo proprio apenas o nome da marca e UMA
 * frase sorteada entre tres. Elas sao as paginas que distribuem autoridade
 * para as de modelo — precisam valer a visita por si.
 */
export async function resumirMarca(
  slugMarca: string,
): Promise<ResumoMarca | null> {
  if (!dbOk()) return null;

  const linhas = await linhasDaMarca(slugMarca);
  if (!linhas.length) return null;

  // 32000 e o marcador de 0 km: entra no preco, mas nao no intervalo de anos.
  const anos = linhas.map((l) => l.ano).filter((a) => a !== ANO_ZERO_KM);
  const comValor = linhas.filter((l) => l.valor != null);
  const referencias = linhas.map((l) => l.referencia).filter((r): r is string => r != null);
  const destaque = (l: FipeRegistro | undefined): DestaqueMarca | null =>
    l && Number(l.valor)
      ? { modelo: l.modelo, slugModelo: l.slugModelo, ano: l.ano, valor: Number(l.valor) }
      : null;
  const maisBarato = comValor.reduce<FipeRegistro | undefined>(
    (m, l) => (!m || Number(l.valor) < Number(m.valor) ? l : m), undefined);
  const maisCaro = comValor.reduce<FipeRegistro | undefined>(
    (m, l) => (!m || Number(l.valor) > Number(m.valor) ? l : m), undefined);

  return {
    totalModelos: new Set(linhas.map((l) => l.slugModelo)).size,
    totalRegistros: linhas.length,
    anoMin: anos.length ? Math.min(...anos) : null,
    anoMax: anos.length ? Math.max(...anos) : null,
    valorMin: maisBarato ? Number(maisBarato.valor) : 0,
    valorMax: maisCaro ? Number(maisCaro.valor) : 0,
    referencia: referencias.length ? referencias.reduce(menor) : null,
    maisBarato: destaque(maisBarato),
    maisCaro: destaque(maisCaro),
  };
}

export async function buscarModelo(
  slugMarca: string,
  slugModelo: string,
): Promise<{ marca: string; modelo: string } | null> {
  if (!dbOk()) return null;

  const row = (await linhasDaMarca(slugMarca)).find((l) => l.slugModelo === slugModelo);
  return row ? { marca: row.marca, modelo: row.modelo } : null;
}

export async function listarPrecosModelo(
  slugMarca: string,
  slugModelo: string,
): Promise<FipeRegistro[]> {
  if (!dbOk()) return [];

  // Já vem do ano mais novo para o mais antigo.
  return (await linhasDaMarca(slugMarca)).filter((l) => l.slugModelo === slugModelo);
}

export async function listarPlacasCacheadas(
  offset: number,
  limit: number,
): Promise<Array<{ placa: string; consultadoEm: Date | null }>> {
  if (!dbOk()) return [];

  return getDb()
    .select({
      placa: veiculos.placa,
      consultadoEm: veiculos.consultadoEm,
    })
    .from(veiculos)
    // Sem filtro de validade: a pagina da placa continua no ar (e indexavel)
    // depois que o cache de 30 dias vence. So entra placa com veiculo
    // identificado, que e a condicao para a pagina ser indexavel.
    .where(and(isNotNull(veiculos.marca), isNotNull(veiculos.modelo)))
    .orderBy(desc(veiculos.consultadoEm))
    .offset(offset)
    .limit(limit);
}

/** A FIPE usa 32000 no lugar do ano para veiculo 0 km. */
export const ANO_ZERO_KM = 32000;

export type EstatisticasModelo = {
  anoNovo: number;
  valorNovo: number;
  anoAntigo: number;
  valorAntigo: number;
  /** Positivo = desvalorizou. Negativo = valorizou (carro de colecao). */
  variacaoPercentual: number;
  /**
   * Taxa anual COMPOSTA, nao a media aritmetica.
   *
   * Dividir a queda total pelos anos da um numero errado e otimista: 84,4% em
   * 15 anos vira "5,6% ao ano", mas um carro perdendo 5,6% ao ano por 15 anos
   * ainda valeria 42% do original — e nao os 15,6% que a tabela mostra. A taxa
   * real nesse caso e 11,6%. Publicar a versao aritmetica em milhares de
   * paginas de preco seria espalhar um numero falso.
   */
  variacaoAnualMedia: number;
  intervaloAnos: number;
  totalAnos: number;
  referencia: string | null;
  temZeroKm: boolean;
};

/**
 * Numeros reais derivados da propria tabela do modelo.
 *
 * Existe para que /tabela-fipe/[marca]/[modelo] tenha conteudo proprio. Sem
 * isto cada uma das ~10 mil paginas de modelo teria como texto unico apenas o
 * nome do modelo mais UMA frase sorteada entre tres — que e exatamente o
 * padrao de conteudo em escala que o Google penaliza, e a penalidade nao fica
 * so nas paginas gerada: atinge o dominio.
 *
 * Tudo aqui e calculado, nada e afirmado sem base na tabela.
 */
export function calcularEstatisticasModelo(
  precos: FipeRegistro[],
): EstatisticasModelo | null {
  // Um valor por ano: o mesmo ano-modelo aparece uma vez por combustivel.
  const porAno = new Map<number, number>();
  let temZeroKm = false;

  for (const p of precos) {
    if (p.ano === ANO_ZERO_KM) {
      temZeroKm = true;
      continue;
    }
    const valor = Number(p.valor);
    if (!Number.isFinite(valor) || valor <= 0) continue;

    const atual = porAno.get(p.ano);
    if (atual === undefined || valor > atual) porAno.set(p.ano, valor);
  }

  // Com um ano so nao ha variacao para medir.
  if (porAno.size < 2) return null;

  const anos = [...porAno.keys()].sort((a, b) => a - b);
  const anoAntigo = anos[0];
  const anoNovo = anos[anos.length - 1];
  const valorAntigo = porAno.get(anoAntigo) as number;
  const valorNovo = porAno.get(anoNovo) as number;

  if (valorNovo <= 0) return null;

  const variacaoPercentual = ((valorNovo - valorAntigo) / valorNovo) * 100;
  const intervaloAnos = anoNovo - anoAntigo;

  // Taxa composta: 1 - (antigo/novo)^(1/anos). Negativa quando o modelo
  // valorizou, o que acontece de verdade em carro de colecao.
  const variacaoAnualMedia =
    intervaloAnos > 0 && valorAntigo > 0
      ? (1 - Math.pow(valorAntigo / valorNovo, 1 / intervaloAnos)) * 100
      : 0;

  return {
    anoNovo,
    valorNovo,
    anoAntigo,
    valorAntigo,
    variacaoPercentual,
    variacaoAnualMedia,
    intervaloAnos,
    totalAnos: porAno.size,
    referencia: precos.find((p) => p.referencia)?.referencia ?? null,
    temZeroKm,
  };
}

export function formatarAnoFipe(ano: number | null | undefined): string {
  if (ano === null || ano === undefined) return "—";
  return ano === ANO_ZERO_KM ? "0 km" : String(ano);
}

export function formatarValorFipe(valor: string | number | null | undefined): string {
  if (valor === null || valor === undefined) return "—";
  const n = typeof valor === "number" ? valor : Number(valor);
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// ─── Familias (27/12/2026) ────────────────────────────────────────────────
//
// A FIPE so tem a VERSAO ("ARGO DRIVE 1.0 6V Flex"). Quem busca digita o
// modelo ("tabela fipe argo"), e o site nao tinha pagina para isso: eram 7.388
// paginas de versao e nenhuma de modelo. A familia e a primeira palavra do nome
// da versao; a pagina dela junta todas as versoes e mostra a faixa por ano.

/**
 * Nomes de modelo com duas palavras. Sem isto "Grand Siena" e "Santa Fe"
 * virariam as paginas "Fiat Grand" e "Hyundai Santa" (conferido no banco em
 * 27/12/2026: sao os unicos primeiros nomes que nao se sustentam sozinhos).
 */
const PREFIXOS_DE_DUAS_PALAVRAS = new Set([
  "grand", "santa", "land", "le", "pt", "club", "space", "classe", "mini",
]);

/** Familias cujo nome a FIPE abrevia de varios jeitos ("Range R.", "R.Evoque"). */
const NOMES_FIXOS: Record<string, string> = {
  range: "Range Rover",
  town: "Town & Country",
};

/** Texto da familia de uma versao: "ARGO", "Grand Siena", "Santa Fe". */
function textoFamiliaDe(modelo: string): string {
  const palavras = modelo.trim().split(/\s+/);
  const primeira = (palavras[0] ?? "").replace(/[,;/]+$/, "");
  if (PREFIXOS_DE_DUAS_PALAVRAS.has(primeira.toLowerCase()) && palavras[1]) {
    // "Fe/GLS" -> "Fe": a barra separa versoes, nao faz parte do nome.
    const segunda = palavras[1].split("/")[0].replace(/[,;]+$/, "");
    if (segunda) return `${primeira} ${segunda}`;
  }
  return primeira;
}

/** Slug da familia de uma versao. */
export function slugFamiliaDe(modelo: string): string {
  return slugify(textoFamiliaDe(modelo));
}

/** Ano com menos versoes que isto nao ganha pagina propria. */
const MIN_VERSOES_PAGINA_ANO = 2;

export type FipeVersaoResumo = {
  slugModelo: string;
  modelo: string;
  anoMin: number | null;
  anoMax: number | null;
  /** Valor do ano mais novo (fora 0 km), para dar uma nocao de preco. */
  valorRecente: number | null;
  temZeroKm: boolean;
};

export type FipeFaixaAno = {
  ano: number;
  versoes: number;
  valorMin: number;
  valorMax: number;
};

export type FipeFamilia = {
  slugFamilia: string;
  nome: string;
  marca: string;
  versoes: FipeVersaoResumo[];
  porAno: FipeFaixaAno[];
  anoMin: number | null;
  anoMax: number | null;
  valorMin: number;
  valorMax: number;
  temZeroKm: boolean;
  referencia: string | null;
  /**
   * Anos (e 32000 = 0 km) que tem pagina propria: "Tabela FIPE Fiat Argo 2020".
   * So entra o ano com 2+ versoes; com uma so, a pagina seria copia de uma
   * linha da pagina da versao.
   */
  anosComPagina: number[];
  /**
   * Familia de uma versao so nao ganha pagina propria: seria copia da pagina
   * da versao. Tambem nao ganha quando o slug bate com o de uma versao.
   */
  temPagina: boolean;
};

/** "ARGO" e "Argo" sao a mesma familia: prefere a grafia que nao grita. */
function nomeDaFamilia(slugFamilia: string, grafias: string[]): string {
  const fixo = NOMES_FIXOS[slugFamilia];
  if (fixo) return fixo;
  const naoGritada = grafias.find((g) => g !== g.toUpperCase());
  if (naoGritada) return naoGritada;
  // A FIPE grita os modelos novos ("ARGO", "ONIX"). So baixa quando e palavra
  // de 4+ letras com vogal: "HB20", "SW4", "CR-V" e "ASX" ficam como estao.
  return grafias[0]
    .split(" ")
    .map((p) =>
      /^[A-ZÀ-Ú]{4,}$/.test(p) && /[AEIOU]/.test(p)
        ? p.charAt(0) + p.slice(1).toLowerCase()
        : p,
    )
    .join(" ");
}

function montarFamilias(linhas: FipeRegistro[]): FipeFamilia[] {
  const slugsDeVersao = new Set(linhas.map((l) => l.slugModelo));
  const grupos = new Map<string, FipeRegistro[]>();
  for (const l of linhas) {
    const slug = slugFamiliaDe(l.modelo);
    if (!slug) continue;
    const grupo = grupos.get(slug);
    if (grupo) grupo.push(l);
    else grupos.set(slug, [l]);
  }

  const familias: FipeFamilia[] = [];
  for (const [slugFamilia, grupo] of grupos) {
    const porVersao = new Map<string, FipeRegistro[]>();
    for (const l of grupo) {
      const v = porVersao.get(l.slugModelo);
      if (v) v.push(l);
      else porVersao.set(l.slugModelo, [l]);
    }

    const versoes: FipeVersaoResumo[] = [...porVersao.entries()]
      .map(([slugModelo, ls]) => {
        const usados = ls.filter((l) => l.ano !== ANO_ZERO_KM);
        const anos = usados.map((l) => l.ano);
        const anoMax = anos.length ? Math.max(...anos) : null;
        const recente = usados
          .filter((l) => l.ano === anoMax)
          .map((l) => Number(l.valor))
          .filter((v) => Number.isFinite(v) && v > 0);
        return {
          slugModelo,
          modelo: ls.map((l) => l.modelo).reduce(menor),
          anoMin: anos.length ? Math.min(...anos) : null,
          anoMax,
          valorRecente: recente.length ? Math.max(...recente) : null,
          temZeroKm: ls.some((l) => l.ano === ANO_ZERO_KM),
        };
      })
      .sort((a, b) => (b.anoMax ?? 0) - (a.anoMax ?? 0) || a.modelo.localeCompare(b.modelo, "pt-BR"));

    const faixas = new Map<number, { versoes: Set<string>; min: number; max: number }>();
    for (const l of grupo) {
      const valor = Number(l.valor);
      if (l.ano === ANO_ZERO_KM || !Number.isFinite(valor) || valor <= 0) continue;
      const f = faixas.get(l.ano);
      if (f) {
        f.versoes.add(l.slugModelo);
        f.min = Math.min(f.min, valor);
        f.max = Math.max(f.max, valor);
      } else {
        faixas.set(l.ano, { versoes: new Set([l.slugModelo]), min: valor, max: valor });
      }
    }
    const porAno: FipeFaixaAno[] = [...faixas.entries()]
      .map(([ano, f]) => ({ ano, versoes: f.versoes.size, valorMin: f.min, valorMax: f.max }))
      .sort((a, b) => b.ano - a.ano);

    const referencias = grupo.map((l) => l.referencia).filter((r): r is string => r != null);
    const temPagina = versoes.length >= 2 && !slugsDeVersao.has(slugFamilia);

    const versoesPorAno = new Map<number, Set<string>>();
    for (const l of grupo) {
      if (!(Number(l.valor) > 0)) continue;
      const v = versoesPorAno.get(l.ano);
      if (v) v.add(l.slugModelo);
      else versoesPorAno.set(l.ano, new Set([l.slugModelo]));
    }

    familias.push({
      slugFamilia,
      nome: nomeDaFamilia(slugFamilia, grupo.map((l) => textoFamiliaDe(l.modelo))),
      marca: grupo.map((l) => l.marca).reduce(menor),
      versoes,
      porAno,
      anoMin: porAno.length ? porAno[porAno.length - 1].ano : null,
      anoMax: porAno.length ? porAno[0].ano : null,
      valorMin: porAno.length ? Math.min(...porAno.map((p) => p.valorMin)) : 0,
      valorMax: porAno.length ? Math.max(...porAno.map((p) => p.valorMax)) : 0,
      temZeroKm: grupo.some((l) => l.ano === ANO_ZERO_KM),
      referencia: referencias.length ? referencias.reduce(menor) : null,
      anosComPagina: temPagina
        ? [...versoesPorAno.entries()]
            .filter(([, v]) => v.size >= MIN_VERSOES_PAGINA_ANO)
            .map(([ano]) => ano)
            .sort((a, b) => b - a)
        : [],
      temPagina,
    });
  }

  return familias.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export async function listarFamilias(slugMarca: string): Promise<FipeFamilia[]> {
  if (!dbOk()) return [];
  return montarFamilias(await linhasDaMarca(slugMarca));
}

/** So devolve familia que tem pagina propria (2+ versoes, sem bater com versao). */
export async function buscarFamilia(
  slugMarca: string,
  slugFamilia: string,
): Promise<FipeFamilia | null> {
  const familia = (await listarFamilias(slugMarca)).find(
    (f) => f.slugFamilia === slugFamilia,
  );
  return familia?.temPagina ? familia : null;
}

/** Endereco da familia de uma versao: a pagina da familia, ou nada. */
export async function familiaDaVersao(
  slugMarca: string,
  modelo: string,
): Promise<FipeFamilia | null> {
  return buscarFamilia(slugMarca, slugFamiliaDe(modelo));
}

// ─── Pagina por ano (27/12/2026) ──────────────────────────────────────────
//
// "tabela fipe argo 2020" e como muita gente busca. A pagina do ano lista as
// versoes daquele ano-modelo, com o preco de cada uma. Sai das mesmas linhas
// da marca que ja estao em cache: nao custa ida nova ao banco.

/** Trecho do endereco: 2020 -> "2020", 0 km -> "0-km". */
export function slugAnoFipe(ano: number): string {
  return ano === ANO_ZERO_KM ? "0-km" : String(ano);
}

/** Inverso de slugAnoFipe. Qualquer outra coisa devolve null (vira 404). */
export function anoDoSlug(slug: string): number | null {
  if (slug === "0-km") return ANO_ZERO_KM;
  if (!/^(19|20)\d{2}$/.test(slug)) return null;
  return Number(slug);
}

export type FipeLinhaAno = {
  slugModelo: string;
  modelo: string;
  combustivel: string;
  valor: number;
  codigo: string;
};

export type FipeFamiliaAno = {
  familia: FipeFamilia;
  ano: number;
  /** Do mais barato para o mais caro. */
  linhas: FipeLinhaAno[];
  versoes: number;
  valorMin: number;
  valorMax: number;
  /** Ano-modelo vizinho, para comparar preco. Nulo no 0 km e nas pontas. */
  anterior: FipeFaixaAno | null;
  seguinte: FipeFaixaAno | null;
  /** Meses de referencia das linhas (a importacao leva semanas; pode ter 2). */
  referencias: string[];
};

export function montarFamiliaAno(
  familia: FipeFamilia,
  linhasMarca: FipeRegistro[],
  ano: number,
): FipeFamiliaAno | null {
  if (!familia.anosComPagina.includes(ano)) return null;

  const doAno = linhasMarca.filter(
    (l) =>
      l.ano === ano &&
      Number(l.valor) > 0 &&
      slugFamiliaDe(l.modelo) === familia.slugFamilia,
  );
  if (!doAno.length) return null;

  const linhas: FipeLinhaAno[] = doAno
    .map((l) => ({
      slugModelo: l.slugModelo,
      modelo: l.modelo,
      combustivel: l.combustivel,
      valor: Number(l.valor),
      codigo: l.codigo,
    }))
    .sort((a, b) => a.valor - b.valor || a.modelo.localeCompare(b.modelo, "pt-BR"));

  const vizinho = (delta: number) =>
    ano === ANO_ZERO_KM
      ? null
      : (familia.porAno.find((p) => p.ano === ano + delta) ?? null);

  return {
    familia,
    ano,
    linhas,
    versoes: new Set(linhas.map((l) => l.slugModelo)).size,
    valorMin: linhas[0].valor,
    valorMax: linhas[linhas.length - 1].valor,
    anterior: vizinho(-1),
    seguinte: vizinho(1),
    referencias: [
      ...new Set(doAno.map((l) => l.referencia).filter((r): r is string => r != null)),
    ],
  };
}

export async function buscarFamiliaAno(
  slugMarca: string,
  slugFamilia: string,
  ano: number,
): Promise<FipeFamiliaAno | null> {
  const familia = await buscarFamilia(slugMarca, slugFamilia);
  if (!familia) return null;
  return montarFamiliaAno(familia, await linhasDaMarca(slugMarca), ano);
}

// ─── Historico mes a mes (27/12/2026) ─────────────────────────────────────
//
// `fipe_historico` guarda um valor por mes. So aparece na pagina quando o
// mesmo ano/combustivel tem 2+ meses guardados.

export type FipeHistoricoLinha = {
  codigo: string;
  ano: number;
  combustivel: string;
  mes: string;
  valor: number;
};

/** Historico da marca inteira, so das chaves com 2+ meses. Uma ida ao banco por semana. */
function historicoDaMarca(slugMarca: string): Promise<FipeHistoricoLinha[]> {
  return lembrar(
    `hist:${slugMarca}`,
    async () => {
      const r = await getDb().execute(sql`
        select h.codigo, h.ano, h.combustivel, h.mes, h.valor::float8 as valor
        from (
          select codigo, ano, combustivel, mes, valor,
                 count(*) over (partition by codigo, ano, combustivel) as meses
          from fipe_historico
          where codigo in (select codigo from fipe_modelos where slug_marca = ${slugMarca})
        ) h
        where h.meses > 1
        order by h.mes`);
      return r.rows as FipeHistoricoLinha[];
    },
    // Lista vazia e resposta valida (marca sem historico ainda): guarda tambem,
    // senao cada pagina gerada iria ao banco perguntar de novo.
    () => false,
  );
}

export type FipeVariacaoMes = {
  ano: number;
  combustivel: string;
  mesDe: string;
  valorDe: number;
  mesPara: string;
  valorPara: number;
  /** Positivo = subiu. */
  variacaoPercentual: number;
};

/** Do mes mais antigo guardado ao mais novo, por ano/combustivel do modelo. */
export function calcularVariacoesMensais(
  precos: Pick<FipeRegistro, "codigo" | "ano" | "combustivel">[],
  historico: FipeHistoricoLinha[],
): FipeVariacaoMes[] {
  const chave = (l: { codigo: string; ano: number; combustivel: string }) =>
    `${l.codigo}|${l.ano}|${l.combustivel}`;
  const porChave = new Map<string, FipeHistoricoLinha[]>();
  for (const h of historico) {
    const lista = porChave.get(chave(h));
    if (lista) lista.push(h);
    else porChave.set(chave(h), [h]);
  }

  const saida: FipeVariacaoMes[] = [];
  for (const p of precos) {
    const meses = (porChave.get(chave(p)) ?? [])
      .filter((h) => h.valor > 0)
      .sort((a, b) => (a.mes < b.mes ? -1 : 1));
    if (meses.length < 2) continue;
    const de = meses[0];
    const para = meses[meses.length - 1];
    saida.push({
      ano: p.ano,
      combustivel: p.combustivel,
      mesDe: rotuloDoMes(de.mes),
      valorDe: de.valor,
      mesPara: rotuloDoMes(para.mes),
      valorPara: para.valor,
      variacaoPercentual: ((para.valor - de.valor) / de.valor) * 100,
    });
  }
  return saida;
}

export async function listarVariacoesMensais(
  slugMarca: string,
  precos: FipeRegistro[],
): Promise<FipeVariacaoMes[]> {
  if (!dbOk()) return [];
  try {
    return calcularVariacoesMensais(precos, await historicoDaMarca(slugMarca));
  } catch {
    // Historico e enfeite: se a leitura falhar, a pagina de preco sai sem ele.
    return [];
  }
}

// ─── Da placa para a FIPE (27/12/2026) ────────────────────────────────────
//
// A pagina da placa montava o link com slugify(marca)/slugify(modelo) do
// fornecedor. O nome que o fornecedor da ("ARGO DRIVE 1.0") quase nunca e o
// nome da FIPE ("ARGO DRIVE 1.0 6V Flex"), entao o link caia em 404. O codigo
// FIPE e a unica chave que as duas fontes dividem.

/** "0012670", "001267-0" e " 001267-0 " viram "001267-0"; resto vira null. */
export function normalizarCodigoFipe(codigo: string | null | undefined): string | null {
  const digitos = (codigo ?? "").replace(/\D/g, "");
  if (digitos.length !== 7) return null;
  return `${digitos.slice(0, 6)}-${digitos.slice(6)}`;
}

/**
 * Endereco da FIPE para um veiculo consultado. Tenta, nesta ordem: a versao
 * pelo codigo FIPE, a pagina do modelo, a pagina da marca. Sem nada disso,
 * devolve a entrada da tabela: nunca um endereco que nao existe.
 */
export async function enderecoFipeDoVeiculo(v: {
  fipeCodigo?: string | null;
  marca?: string | null;
  modelo?: string | null;
}): Promise<string> {
  const raiz = "/tabela-fipe";
  if (!dbOk()) return raiz;

  const codigo = normalizarCodigoFipe(v.fipeCodigo);
  if (codigo) {
    const achado = await lembrar(
      `codigo:${codigo}`,
      () =>
        getDb()
          .select({
            slugMarca: fipeModelos.slugMarca,
            slugModelo: fipeModelos.slugModelo,
          })
          .from(fipeModelos)
          .where(eq(fipeModelos.codigo, codigo))
          .limit(1),
      (linhas) => linhas.length === 0,
    ).catch(() => []);
    if (achado[0]) return `${raiz}/${achado[0].slugMarca}/${achado[0].slugModelo}`;
  }

  const slugMarca = v.marca ? slugify(v.marca) : "";
  if (!slugMarca) return raiz;
  const marca = await buscarMarca(slugMarca).catch(() => null);
  if (!marca) return raiz;

  if (v.modelo) {
    const familia = await familiaDaVersao(slugMarca, v.modelo).catch(() => null);
    if (familia) return `${raiz}/${slugMarca}/${familia.slugFamilia}`;
  }
  return `${raiz}/${slugMarca}`;
}

// ─── Comparador de carro contra carro (28/12/2026) ────────────────────────

export type FipeParSugerido = {
  href: string;
  a: { marca: string; nome: string };
  b: { marca: string; nome: string };
};

/**
 * Os pares de PARES_SUGERIDOS que existem hoje na FIPE, com o nome de cada
 * carro. Par com modelo que sumiu fica de fora, em vez de virar link quebrado.
 */
export async function paresSugeridosValidos(): Promise<FipeParSugerido[]> {
  if (!dbOk()) return [];

  // Guardado como as marcas: sem isto, cada pagina de modelo leria do cache
  // as linhas de umas quinze marcas so para montar meia duzia de links.
  return lembrar("pares-sugeridos", montarParesSugeridos, (p) => p.length === 0);
}

async function montarParesSugeridos(): Promise<FipeParSugerido[]> {
  const pares = await Promise.all(
    PARES_SUGERIDOS.map(async ([x, y]) => {
      const [fa, fb] = await Promise.all([
        buscarFamilia(x.marca, x.modelo),
        buscarFamilia(y.marca, y.modelo),
      ]);
      if (!fa || !fb) return null;
      return {
        href: enderecoVersus(x, y),
        a: { marca: fa.marca, nome: fa.nome },
        b: { marca: fb.marca, nome: fb.nome },
      };
    }),
  );

  return pares.filter((p): p is FipeParSugerido => p !== null);
}
