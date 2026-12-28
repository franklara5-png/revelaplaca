import { describe, expect, it } from "vitest";
import { DESTINO_PADRAO, destinoSeguro } from "./destino-login";

describe("destinoSeguro", () => {
  it("aceita caminho do proprio site", () => {
    expect(destinoSeguro("/painel")).toBe("/painel");
    expect(destinoSeguro("/painel/laudos?x=1")).toBe("/painel/laudos?x=1");
    expect(destinoSeguro(["/painel/conta", "/outro"])).toBe("/painel/conta");
  });

  it("sem valor cai no painel", () => {
    expect(destinoSeguro(undefined)).toBe(DESTINO_PADRAO);
    expect(destinoSeguro("")).toBe(DESTINO_PADRAO);
  });

  it("recusa endereco de fora", () => {
    for (const ruim of [
      "https://golpe.com",
      "//golpe.com",
      "/\\golpe.com",
      "javascript:alert(1)",
      "painel",
      "/painel\n//golpe.com",
      "/ painel",
    ]) {
      expect(destinoSeguro(ruim)).toBe(DESTINO_PADRAO);
    }
  });

  it("recusa login, admin e api", () => {
    expect(destinoSeguro("/login")).toBe(DESTINO_PADRAO);
    expect(destinoSeguro("/login?callbackUrl=/login")).toBe(DESTINO_PADRAO);
    expect(destinoSeguro("/admin/pedidos")).toBe(DESTINO_PADRAO);
    expect(destinoSeguro("/api/auth/sign-out")).toBe(DESTINO_PADRAO);
  });

  it("recusa valor comprido demais", () => {
    expect(destinoSeguro("/" + "a".repeat(300))).toBe(DESTINO_PADRAO);
  });
});
