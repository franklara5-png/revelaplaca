import "server-only";

import { getCache } from "@vercel/functions";
import { asc, desc, eq, gt, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { fipeModelos, veiculos } from "@/db/schema";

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
    .where(gt(veiculos.expiraEm, new Date()))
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
