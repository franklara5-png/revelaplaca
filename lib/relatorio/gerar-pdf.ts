import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { formatarDataHora, normalizarRelatorio } from "@/lib/relatorio/normalizar";
import type { SecaoRelatorio } from "@/lib/relatorio/types";
import { formatarPlaca } from "@/lib/placa";
import { SITE_NAME } from "@/lib/site-url";

/**
 * PDF do relatorio completo (28/12/2026).
 *
 * O acesso ao link do relatorio vence em 90 dias; o cliente pagou e precisa
 * poder guardar o que comprou. O PDF mostra exatamente o que a tela mostra
 * (mesmo normalizarRelatorio), nada alem.
 */

const MARGEM = 50;
const LARGURA = 595;
const ALTURA = 842;
const LARGURA_UTIL = LARGURA - MARGEM * 2;

const ROTULO_STATUS: Record<SecaoRelatorio["status"], string> = {
  ok: "Nada consta",
  alerta: "Verificar",
  risco: "Atenção",
  desconhecido: "Indisponível",
};

const COR_STATUS: Record<SecaoRelatorio["status"], [number, number, number]> = {
  ok: [0.08, 0.5, 0.24],
  alerta: [0.71, 0.45, 0.04],
  risco: [0.73, 0.11, 0.11],
  desconhecido: [0.45, 0.45, 0.5],
};

/**
 * As fontes padrao do PDF so desenham WinAnsi. O texto das secoes vem do
 * fornecedor e pode trazer qualquer coisa (seta, emoji, aspas curvas): um
 * caractere fora da tabela derruba a geracao inteira. Troca o que tem
 * equivalente e tira o resto.
 */
export function textoParaPdf(texto: string): string {
  return texto
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ")
    .replace(/\t/g, "  ")
    .replace(/[^\n\x20-\x7E\u00A1-\u00FF]/g, "");
}

export function valorParaTexto(valor: unknown): string {
  if (valor === null || valor === undefined || valor === "") return "-";
  if (typeof valor === "boolean") return valor ? "Sim" : "Não";
  if (typeof valor === "object") return JSON.stringify(valor, null, 2);
  return String(valor);
}

/** Quebra pela largura real da fonte; palavra maior que a linha e cortada. */
export function quebrarLinhas(
  texto: string,
  font: Pick<PDFFont, "widthOfTextAtSize">,
  size: number,
  largura: number,
): string[] {
  const linhas: string[] = [];

  for (const paragrafo of texto.split("\n")) {
    let atual = "";
    for (const palavraInteira of paragrafo.split(" ")) {
      let palavra = palavraInteira;

      while (font.widthOfTextAtSize(palavra, size) > largura) {
        let corte = palavra.length - 1;
        while (
          corte > 1 &&
          font.widthOfTextAtSize(palavra.slice(0, corte), size) > largura
        ) {
          corte--;
        }
        if (atual) {
          linhas.push(atual);
          atual = "";
        }
        linhas.push(palavra.slice(0, corte));
        palavra = palavra.slice(corte);
      }

      const candidato = atual ? `${atual} ${palavra}` : palavra;
      if (atual && font.widthOfTextAtSize(candidato, size) > largura) {
        linhas.push(atual);
        atual = palavra;
      } else {
        atual = candidato;
      }
    }
    linhas.push(atual);
  }

  return linhas;
}

export async function gerarRelatorioPdf(
  placa: string,
  dados: Record<string, unknown>,
  opcoes: { geradoEm?: Date | null; validoAte?: Date | null } = {},
): Promise<Uint8Array> {
  const resumo = normalizarRelatorio(placa, dados);
  const placaFmt = formatarPlaca(placa);

  const doc = await PDFDocument.create();
  doc.setTitle(`Relatório veicular ${placaFmt}`);
  doc.setAuthor(SITE_NAME);

  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  let page = doc.addPage([LARGURA, ALTURA]);
  let y = ALTURA - MARGEM;

  function garantir(altura: number) {
    if (y - altura < MARGEM + 30) {
      page = doc.addPage([LARGURA, ALTURA]);
      y = ALTURA - MARGEM;
    }
  }

  function escrever(
    texto: string,
    o: {
      size?: number;
      bold?: boolean;
      indent?: number;
      gap?: number;
      cor?: [number, number, number];
    } = {},
  ) {
    const size = o.size ?? 10;
    const f = o.bold ? fontBold : font;
    const indent = o.indent ?? 0;
    const [r, g, b] = o.cor ?? [0.1, 0.1, 0.12];

    for (const linha of quebrarLinhas(
      textoParaPdf(texto),
      f,
      size,
      LARGURA_UTIL - indent,
    )) {
      garantir(size + 6);
      page.drawText(linha, {
        x: MARGEM + indent,
        y,
        size,
        font: f,
        color: rgb(r, g, b),
      });
      y -= size + (o.gap ?? 4);
    }
  }

  function regua() {
    garantir(14);
    page.drawLine({
      start: { x: MARGEM, y },
      end: { x: LARGURA - MARGEM, y },
      thickness: 0.5,
      color: rgb(0.85, 0.85, 0.88),
    });
    y -= 14;
  }

  const cinza: [number, number, number] = [0.4, 0.4, 0.45];

  escrever(SITE_NAME, { size: 11, bold: true, cor: [0.05, 0.33, 0.36] });
  escrever(`Relatório veicular - placa ${placaFmt}`, {
    size: 18,
    bold: true,
    gap: 8,
  });

  if (opcoes.geradoEm) {
    escrever(`Relatório gerado em ${formatarDataHora(opcoes.geradoEm.toISOString())}`, {
      size: 9,
      cor: cinza,
    });
  }
  escrever(
    `${resumo.totalVerificacoes} ${resumo.totalVerificacoes === 1 ? "verificação realizada" : "verificações realizadas"}, ${resumo.totalApontamentos} com ${resumo.totalApontamentos === 1 ? "apontamento" : "apontamentos"}.`,
    { size: 9, cor: cinza, gap: 10 },
  );

  escrever(
    resumo.totalApontamentos > 0
      ? "Foram encontrados registros que merecem atenção. Analise cada seção abaixo."
      : "Nenhum registro crítico encontrado nas verificações realizadas.",
    { size: 11, bold: true, gap: 10 },
  );

  for (const secao of resumo.secoes) {
    regua();
    garantir(40);
    escrever(secao.titulo, { size: 13, bold: true, gap: 3 });
    escrever(ROTULO_STATUS[secao.status], {
      size: 10,
      bold: true,
      cor: COR_STATUS[secao.status],
      gap: 6,
    });

    if (secao.status === "ok" && secao.fonte && secao.consultadoEm) {
      escrever(
        `Nada consta. Verificado em ${secao.fonte} em ${formatarDataHora(secao.consultadoEm)}.`,
        { cor: cinza },
      );
    }

    if (secao.status === "desconhecido") {
      escrever("Fonte indisponível no momento da consulta.", { cor: cinza });
    }

    if ((secao.status === "alerta" || secao.status === "risco") && secao.dados) {
      for (const [chave, valor] of Object.entries(secao.dados)) {
        escrever(chave.replace(/_/g, " ").toUpperCase(), {
          size: 8,
          bold: true,
          cor: cinza,
          gap: 2,
        });
        escrever(valorParaTexto(valor), { indent: 8, gap: 3 });
        y -= 4;
      }
      if (secao.fonte && secao.consultadoEm) {
        escrever(
          `Fonte: ${secao.fonte}, em ${formatarDataHora(secao.consultadoEm)}.`,
          { size: 8, cor: cinza },
        );
      }
    }

    y -= 4;
  }

  regua();
  escrever(
    "Dados obtidos de fontes públicas e parceiros autorizados. Uso informativo: não substitui vistoria presencial ou consulta oficial.",
    { size: 8, cor: cinza },
  );
  if (opcoes.validoAte) {
    escrever(
      `O acesso on-line a este relatório vale até ${opcoes.validoAte.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}. Este arquivo continua seu depois disso.`,
      { size: 8, cor: cinza },
    );
  }

  const paginas = doc.getPages();
  paginas.forEach((p, i) => {
    p.drawText(
      textoParaPdf(
        `${SITE_NAME} - relatório da placa ${placaFmt} - página ${i + 1} de ${paginas.length}`,
      ),
      { x: MARGEM, y: 30, size: 8, font, color: rgb(0.45, 0.45, 0.5) },
    );
  });

  return doc.save();
}
