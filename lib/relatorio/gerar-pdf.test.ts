import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  gerarRelatorioPdf,
  quebrarLinhas,
  textoParaPdf,
  valorParaTexto,
} from "./gerar-pdf";

// Fonte de mentira: cada caractere mede `size / 2`.
const fonte = {
  widthOfTextAtSize: (texto: string, size: number) => (texto.length * size) / 2,
};

describe("textoParaPdf", () => {
  it("mantem os acentos do portugues", () => {
    expect(textoParaPdf("Restrição judicial — não há débitos")).toBe(
      "Restrição judicial - não há débitos",
    );
  });

  it("tira o que a fonte do PDF nao desenha", () => {
    expect(textoParaPdf("Leilão → 2020 🚗 “ok”")).toBe('Leilão  2020  "ok"');
  });
});

describe("valorParaTexto", () => {
  it("traduz booleano e vazio", () => {
    expect(valorParaTexto(true)).toBe("Sim");
    expect(valorParaTexto(false)).toBe("Não");
    expect(valorParaTexto(null)).toBe("-");
    expect(valorParaTexto("")).toBe("-");
  });

  it("abre objeto em texto", () => {
    expect(valorParaTexto({ ano: 2020 })).toContain('"ano": 2020');
  });
});

describe("quebrarLinhas", () => {
  it("quebra pela largura e respeita a quebra de linha do texto", () => {
    // size 10 => 5 por caractere; largura 50 => 10 caracteres por linha.
    expect(quebrarLinhas("aaaa bbbb cccc\ndd", fonte, 10, 50)).toEqual([
      "aaaa bbbb",
      "cccc",
      "dd",
    ]);
  });

  it("corta palavra maior que a linha em vez de estourar a margem", () => {
    const linhas = quebrarLinhas("x".repeat(25), fonte, 10, 50);
    expect(linhas).toEqual(["x".repeat(10), "x".repeat(10), "x".repeat(5)]);
  });
});

describe("gerarRelatorioPdf", () => {
  it("gera um PDF valido com apontamentos, secao limpa e secao indisponivel", async () => {
    const bytes = await gerarRelatorioPdf(
      "ABC1D23",
      {
        leilao: { leiloeiro: "Leilões → Sul 🚗", lote: 12, detalhes: { ano: 2020 } },
        sinistro: {},
        gravame: { descricao: "palavra ".repeat(400) },
        _meta: {
          fonte: "Parceiro veicular autorizado",
          consultadoEm: "2026-12-01T12:00:00.000Z",
          indisponivel: ["debitos"],
        },
      },
      { geradoEm: new Date("2026-12-01T12:00:00Z"), validoAte: new Date("2027-03-01T12:00:00Z") },
    );

    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    // O gravame de 400 palavras nao cabe em uma pagina: tem de abrir outra.
    expect(doc.getPageCount()).toBeGreaterThan(1);
    expect(doc.getTitle()).toBe("Relatório veicular ABC-1D23");
  });

  it("relatorio sem nenhuma secao preenchida tambem gera", async () => {
    const bytes = await gerarRelatorioPdf("ABC1234", {});
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  });
});
