import { describe, expect, it } from "vitest";
import { ipNaoConta, listaIpsNaoContar, temCookieNaoContar } from "@/lib/track/nao-contar";

describe("não contar as visitas do Frank", () => {
  const lista = listaIpsNaoContar("177.68.36.91, 2804:7F0:6783:ABE5:");

  it("IP exato e prefixo IPv6 da rede de casa", () => {
    expect(ipNaoConta("177.68.36.91", lista)).toBe(true);
    expect(ipNaoConta("::ffff:177.68.36.91", lista)).toBe(true);
    expect(ipNaoConta("2804:7f0:6783:abe5:99a:42a4:af05:910c", lista)).toBe(true);
  });

  it("não pega vizinho de faixa nem IP vazio", () => {
    expect(ipNaoConta("177.68.36.9", lista)).toBe(false);
    expect(ipNaoConta("177.68.36.910", lista)).toBe(false);
    expect(ipNaoConta("2804:7f0:6783:abe6::1", lista)).toBe(false);
    expect(ipNaoConta("", lista)).toBe(false);
    expect(ipNaoConta(null, lista)).toBe(false);
    expect(ipNaoConta("177.68.36.91", [])).toBe(false);
  });

  it("acha o cookie no meio dos outros", () => {
    expect(temCookieNaoContar("nao_contar=1")).toBe(true);
    expect(temCookieNaoContar("a=b; nao_contar=1; c=d")).toBe(true);
    expect(temCookieNaoContar("xnao_contar=1")).toBe(false);
    expect(temCookieNaoContar("nao_contar=0")).toBe(false);
    expect(temCookieNaoContar(null)).toBe(false);
  });
});
