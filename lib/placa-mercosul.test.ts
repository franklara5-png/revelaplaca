import { describe, expect, it } from "vitest";
import { converterPlaca } from "./placa-mercosul";

describe("converterPlaca", () => {
  it("antiga -> Mercosul troca so o segundo numero", () => {
    expect(converterPlaca("abc-1234")).toEqual({
      ok: true, formato: "antiga", antiga: "ABC1234", mercosul: "ABC1C34",
    });
    expect(converterPlaca("XYZ9090")).toMatchObject({ mercosul: "XYZ9A90" });
  });

  it("Mercosul -> antiga quando a letra vai de A a J", () => {
    expect(converterPlaca("ABC1C34")).toMatchObject({ formato: "mercosul", antiga: "ABC1234" });
    expect(converterPlaca("BRA2J19")).toMatchObject({ antiga: "BRA2919" });
  });

  it("Mercosul nascida Mercosul nao tem placa antiga", () => {
    expect(converterPlaca("RIO2K18")).toMatchObject({ ok: true, antiga: null });
  });

  it("recusa formato errado", () => {
    expect(converterPlaca("AB12345").ok).toBe(false);
    expect(converterPlaca("ABC12").ok).toBe(false);
  });
});
