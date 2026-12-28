/**
 * Importa a Tabela FIPE (carros) para `fipe_modelos`.
 *
 * API: parallelum.com.br v1. A v2 usada antes foi desligada (responde 404) e
 * os nomes de campo mudaram por completo entre as duas versoes.
 *
 * Uso (o banco e obrigatorio: --db=main ou --db=branch):
 *   npm run import:fipe -- --db=main           # producao (DATABASE_URL)
 *   npm run import:fipe -- --db=branch         # copia de teste (DATABASE_URL_BRANCH)
 *   FIPE_IMPORT_LIMIT=3 npm run import:fipe -- --db=branch   # so 3 marcas (teste)
 *   FIPE_IMPORT_CONCURRENCY=10 npm run import:fipe -- --db=main
 *   FIPE_IMPORT_RESET=1 npm run import:fipe -- --db=main     # reimporta as ja concluidas
 *
 * O progresso fica na tabela `fipe_import_progresso` (Neon), nao mais em
 * arquivo local — e a mesma tabela que o cron em
 * app/api/cron/importa-fipe/route.ts usa pra resumir a importacao sozinho
 * todo dia. Checkpoint unico: rodar este script manualmente nao reimporta o
 * que o cron ja fez, e vice-versa. Da pra interromper com Ctrl+C a qualquer
 * momento — cada marca so conta como concluida depois de gravada por
 * inteiro.
 */
import "dotenv/config";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import {
  buscarMarcas,
  criarEstadoCota,
  importarMarca,
  lerMarcasConcluidas,
  marcarMarcaConcluida,
  ordenarPorProcura,
  CotaEsgotada,
  type MarcaV1,
} from "../lib/fipe-import";

const CONCURRENCY = Number(process.env.FIPE_IMPORT_CONCURRENCY ?? 6);
const LIMITE_MARCAS = process.env.FIPE_IMPORT_LIMIT
  ? Number(process.env.FIPE_IMPORT_LIMIT)
  : undefined;

async function main() {
  // Regra da casa: script que toca o Neon diz em qual banco. Sem isto, um
  // teste rodado por engano gravava direto na producao.
  const alvo = process.argv
    .find((a) => a.startsWith("--db="))
    ?.slice("--db=".length);
  if (alvo !== "main" && alvo !== "branch") {
    console.error(
      "Diga o banco: --db=main (producao) ou --db=branch (copia de teste).\n" +
        "Exemplo: npm run import:fipe -- --db=branch",
    );
    process.exit(1);
  }
  const variavel = alvo === "main" ? "DATABASE_URL" : "DATABASE_URL_BRANCH";
  const url = process.env[variavel];
  if (!url) {
    console.error(`${variavel} nao configurada`);
    process.exit(1);
  }
  console.info(`Banco: ${alvo} (${variavel})`);

  const db = drizzle(neon(url));
  const cota = criarEstadoCota();
  const marcas = await buscarMarcas(cota);
  const marcasAlvo: MarcaV1[] = LIMITE_MARCAS
    ? marcas.slice(0, LIMITE_MARCAS)
    : marcas;
  const feitas = process.env.FIPE_IMPORT_RESET
    ? new Set<string>()
    : await lerMarcasConcluidas(db);
  const pendentes = ordenarPorProcura(
    marcasAlvo.filter((m) => !feitas.has(m.codigo)),
  );

  console.info(
    `FIPE v1 - ${pendentes.length} marcas pendentes de ${marcasAlvo.length}` +
      ` - concorrencia ${CONCURRENCY}` +
      (feitas.size ? ` - ${feitas.size} ja concluidas (fipe_import_progresso)` : ""),
  );

  let totalInseridos = 0;
  let totalErros = 0;

  for (const marca of pendentes) {
    const resultado = await importarMarca(db, marca, cota, {
      concorrencia: CONCURRENCY,
    });

    totalInseridos += resultado.inseridos;
    totalErros += resultado.erros;

    if (resultado.erros === 0) {
      await marcarMarcaConcluida(db, marca);
      console.info(`ok ${marca.nome} (${resultado.modelos} modelos)`);
    } else {
      console.warn(
        `! ${marca.nome}: ${resultado.erros} falhas — nao marcada como concluida,` +
          ` sera refeita na proxima execucao` +
          (resultado.erros > 10
            ? ". Muitos erros costumam ser HTTP 429: baixe FIPE_IMPORT_CONCURRENCY."
            : ""),
      );
    }

    if (resultado.cotaEsgotada) {
      throw new CotaEsgotada(cota.esgotadaEm ?? 86_400);
    }
  }

  console.info(`\nConcluido: ${totalInseridos} registros, ${totalErros} erros.`);
}

main().catch((erro) => {
  if (erro instanceof CotaEsgotada) {
    const liberaEm = new Date(Date.now() + erro.segundos * 1000);
    console.error(
      `\nCOTA DIARIA DA API ESGOTADA.\n` +
        `A parallelum v1 respondeu 429 com Retry-After de ${erro.segundos}s ` +
        `(~${Math.ceil(erro.segundos / 3600)}h).\n` +
        `Libera por volta de ${liberaEm.toLocaleString("pt-BR")}.\n\n` +
        `O progresso ja gravado esta intacto na tabela: rodar de novo depois\n` +
        `desse horario retoma exatamente de onde parou, sem repetir o que ja\n` +
        `entrou.\n` +
        `Para gastar menos cota por dia: FIPE_IMPORT_CONCURRENCY=3\n`,
    );
    // exitCode em vez de exit(): com o handle HTTP do neon ainda aberto, o
    // exit() abrupto derruba o libuv com assertion no Windows.
    process.exitCode = 2;
    return;
  }

  const msg = (erro as Error)?.message ?? String(erro);
  if (msg.includes("429")) {
    console.error(
      "\nA API esta limitando as requisicoes (HTTP 429) em rajada.\n" +
        "Espere alguns minutos e rode de novo — o progresso retoma de onde parou.",
    );
  } else {
    console.error(erro);
  }

  process.exit(1);
});
