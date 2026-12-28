import { NextResponse } from "next/server";
import { gerarRelatorioPdf } from "@/lib/relatorio/gerar-pdf";
import { buscarRelatorioValidoPorToken } from "@/lib/relatorios";
import { normalizarPlaca } from "@/lib/placa";

type Props = { params: Promise<{ token: string }> };

/**
 * PDF do relatorio pago. A chave de acesso e a mesma da pagina
 * /relatorio/[token]: quem tem o link ve a tela e baixa o arquivo; link
 * vencido ou inexistente da 404 nos dois.
 */
export async function GET(_request: Request, { params }: Props) {
  const { token } = await params;

  // Os tokens sao nanoid: descarta lixo antes de ir ao banco.
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(token)) {
    return NextResponse.json({ erro: "Relatório não encontrado." }, { status: 404 });
  }

  const relatorio = await buscarRelatorioValidoPorToken(token).catch(() => null);
  if (!relatorio) {
    return NextResponse.json({ erro: "Relatório não encontrado." }, { status: 404 });
  }

  try {
    const pdf = await gerarRelatorioPdf(
      relatorio.placa,
      relatorio.dados as Record<string, unknown>,
      { geradoEm: relatorio.criadoEm, validoAte: relatorio.expiraEm },
    );

    const placa = normalizarPlaca(relatorio.placa).replace(/[^A-Z0-9]/gi, "");
    return new NextResponse(Buffer.from(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="relatorio-${placa}.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch (erro) {
    console.error("[relatorio/pdf]", erro);
    return NextResponse.json(
      { erro: "Não foi possível gerar o PDF. Tente novamente." },
      { status: 500 },
    );
  }
}
