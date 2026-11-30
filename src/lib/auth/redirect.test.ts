import { describe, expect, it } from "vitest";
import { safeRedirectPath, withRedirect } from "./redirect";

describe("safeRedirectPath", () => {
  it.each(["/carrinho", "/eventos/evt-1?lote=2", "/conta/pedidos/123#topo"])("aceita caminho interno %s", (value) => {
    expect(safeRedirectPath(value)).toBe(value);
  });

  it.each([null, undefined, "", "carrinho", "https://malicioso.com", "//malicioso.com", "/\\malicioso.com"])(
    "rejeita destino externo ou inválido %s",
    (value) => {
      expect(safeRedirectPath(value)).toBeNull();
    },
  );

  it.each(["/login", "/cadastro", "/login?redirect=/carrinho"])("rejeita rota de autenticação %s", (value) => {
    expect(safeRedirectPath(value)).toBeNull();
  });
});

describe("withRedirect", () => {
  it("anexa o destino codificado", () => {
    expect(withRedirect("/cadastro", "/carrinho?x=1")).toBe("/cadastro?redirect=%2Fcarrinho%3Fx%3D1");
  });

  it("preserva parâmetros existentes", () => {
    expect(withRedirect("/cadastro?intent=BUY", "/carrinho")).toBe("/cadastro?intent=BUY&redirect=%2Fcarrinho");
  });

  it("mantém o caminho sem destino válido", () => {
    expect(withRedirect("/cadastro", "//malicioso.com")).toBe("/cadastro");
    expect(withRedirect("/cadastro", null)).toBe("/cadastro");
  });
});
