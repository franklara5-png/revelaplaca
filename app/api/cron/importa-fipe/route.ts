import { NextResponse } from "next/server";
import { cronAutorizado } from "@/lib/cron-auth";
import { getDb } from "@/db";
import {
  buscarMarcas,
  criarEstadoCota,
  importarMarca,
  lerMarcasConcluidas,
  marcarMarcaConcluida,
  ordenarPorProcura,
  reiniciarCicloSeVencido,
} from "@/lib/fipe-import";

export const runtime = "nodejs";
export const maxDuration = 300;

// Margem sob o maxDuration pra sempre sobrar tempo de responder antes do
// Vercel matar a funcao no meio de uma marca.
const ORCAMENTO_MS = 4 * 60 * 1000;
const CONCORRENCIA = Number(process.env.FIPE_IMPORT_CONCURRENCY ?? 4);

export async function GET(request: Request) {
  if (!cronAutorizado(request)) {
    return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });
  }

  const db = getDb();
  const cota = criarEstadoCota();
  const inicio = Date.now();

  const [marcas, feitas] = await Promise.all([
    buscarMarcas(cota),
    lerMarcasConcluidas(db),
  ]);
  let pendentes = ordenarPorProcura(
    marcas.filter((m) => !feitas.has(m.codigo)),
  );

  // Volta completa e ja antiga: recomeca, para os precos acompanharem a FIPE
  // (que muda todo mes) e o historico ganhar um mes novo.
  let cicloReiniciado = false;
  if (pendentes.length === 0 && marcas.length > 0) {
    cicloReiniciado = await reiniciarCicloSeVencido(db);
    if (cicloReiniciado) pendentes = ordenarPorProcura(marcas);
  }

  let marcasConcluidas = 0;
  let registrosInseridos = 0;
  let erros = 0;
  let cotaEsgotada = false;
  let processadas = 0;

  for (const marca of pendentes) {
    if (Date.now() - inicio > ORCAMENTO_MS) break;

    const resultado = await importarMarca(db, marca, cota, {
      concorrencia: CONCORRENCIA,
      // Dentro da marca também: uma marca grande sozinha passa do teto.
      prazo: inicio + ORCAMENTO_MS,
    });

    processadas++;
    registrosInseridos += resultado.inseridos;
    erros += resultado.erros;

    if (resultado.erros === 0) {
      marcasConcluidas++;
      await marcarMarcaConcluida(db, marca);
    }

    if (resultado.cotaEsgotada) {
      cotaEsgotada = true;
      break;
    }
  }

  return NextResponse.json({
    ok: true,
    marcasNoCatalogo: marcas.length,
    marcasPendentesAntes: pendentes.length,
    marcasProcessadas: processadas,
    marcasConcluidas,
    registrosInseridos,
    erros,
    cotaEsgotada,
    cicloReiniciado,
    duracaoMs: Date.now() - inicio,
  });
}
