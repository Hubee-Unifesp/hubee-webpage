import { describe, expect, it } from "vitest";
import { validarCategoria } from "./categoria-form-modal";
import { validarLoteEvento } from "./lote-evento-form-modal";

describe("validarLoteEvento", () => {
  it("exige nome e fim depois do início", () => {
    expect(validarLoteEvento("  ", "", "")).toEqual({ nome: "O nome do lote é obrigatório." });
    expect(validarLoteEvento("1º Lote", "2026-12-10T10:00", "2026-12-09T10:00")).toEqual({
      fim: "O fim das vendas deve ser depois do início.",
    });
    expect(validarLoteEvento("1º Lote", "", "")).toEqual({});
  });
});

describe("validarCategoria", () => {
  it("lê preço em reais, aceita 0 (gratuito) e quantidade inteira", () => {
    expect(validarCategoria({ modalidade: "meia", preco: "40,50", quantidade: "200", descricao: "  Leve a carteirinha  " })).toEqual({
      erros: {},
      payload: { modality: "meia", price: 40.5, quantity: 200, description: "Leve a carteirinha" },
    });
    expect(validarCategoria({ modalidade: "inteira", preco: "0", quantidade: "100", descricao: "" })).toEqual({
      erros: {},
      payload: { modality: "inteira", price: 0, quantity: 100, description: null },
    });
  });

  it("recusa valores inválidos e quantidade abaixo do já vendido", () => {
    const { erros, payload } = validarCategoria({ modalidade: "", preco: "abc", quantidade: "10", descricao: "" }, 20);
    expect(payload).toBeNull();
    expect(erros).toEqual({
      modalidade: "Escolha a categoria.",
      preco: "Informe um valor válido, com até 2 casas decimais.",
      quantidade: "Não pode ser menor que os 20 já vendidos.",
    });
  });
});
