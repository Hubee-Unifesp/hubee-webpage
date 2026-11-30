import { describe, expect, it } from "vitest";
import type { SugestaoDespesa } from "@/types/planejamento";
import {
  agruparSugestoes,
  criarItensSugestao,
  estadoCategoria,
  paraPayload,
  resumoSelecionado,
  sugestaoValida,
  valorSugestao,
} from "./sugestoes.data";

const sugestao = (overrides: Partial<SugestaoDespesa> = {}): SugestaoDespesa => ({
  description: "Seguranças",
  group: "fixed",
  category: "Staff",
  quantity: 4,
  unitPrice: 220,
  notes: "4 seguranças por 6 horas",
  topic: "staff",
  ...overrides,
});

describe("sugestões de despesas com IA", () => {
  it("marca todas as sugestões por padrão com uma chave estável", () => {
    const itens = criarItensSugestao([sugestao(), sugestao({ description: "Bartenders" })]);

    expect(itens.map(({ chave, selecionado }) => [chave, selecionado])).toEqual([
      ["sugestao-0-segurancas", true],
      ["sugestao-1-bartenders", true],
    ]);
  });

  it("mantém desmarcado o item que a pessoa desmarcou quando a lista volta da IA", () => {
    const anteriores = criarItensSugestao([sugestao()]).map((item) => ({ ...item, selecionado: false }));

    const itens = criarItensSugestao([sugestao(), sugestao({ description: "Limpeza" })], anteriores);

    expect(itens.map((item) => item.selecionado)).toEqual([false, true]);
  });

  it("agrupa por grupo na ordem do orçamento e por categoria", () => {
    const itens = criarItensSugestao([
      sugestao({ description: "Instagram", group: "marketing", category: "MKT" }),
      sugestao({ description: "Copos", group: "variable", category: "Bar" }),
      sugestao(),
      sugestao({ description: "Brigadista", category: "Staff" }),
      sugestao({ description: "Palco", category: "Estrutura" }),
    ]);

    const grupos = agruparSugestoes(itens);

    expect(grupos.map((grupo) => grupo.grupo)).toEqual(["fixed", "variable", "marketing"]);
    expect(grupos[0].categorias.map(({ category, itens: lista }) => [category, lista.length])).toEqual([
      ["Staff", 2],
      ["Estrutura", 1],
    ]);
  });

  it("soma só os itens marcados, respeitando a quantidade e o valor editados", () => {
    const [primeiro, segundo, terceiro] = criarItensSugestao([
      sugestao(),
      sugestao({ description: "Gelo", quantity: 3, unitPrice: 19.99 }),
      sugestao({ description: "Palco", quantity: 1, unitPrice: 5000 }),
    ]);

    const resumo = resumoSelecionado([
      { ...primeiro, quantity: 5 },
      segundo,
      { ...terceiro, selecionado: false },
    ]);

    expect(resumo).toEqual({ quantidade: 2, total: 1159.97, aCotar: 0 });
    expect(valorSugestao({ quantity: 3, unitPrice: 19.99 })).toBe(59.97);
  });

  it("indica categoria toda marcada, parcialmente marcada ou desmarcada", () => {
    const itens = criarItensSugestao([sugestao(), sugestao({ description: "Brigadista" })]);

    expect(estadoCategoria(itens)).toBe(true);
    expect(estadoCategoria([itens[0], { ...itens[1], selecionado: false }])).toBe("indeterminate");
    expect(estadoCategoria(itens.map((item) => ({ ...item, selecionado: false })))).toBe(false);
  });

  it("só aceita quantidade maior que zero e valor não negativo", () => {
    expect(sugestaoValida({ quantity: 1, unitPrice: 0 })).toBe(true);
    expect(sugestaoValida({ quantity: 0, unitPrice: 10 })).toBe(false);
    expect(sugestaoValida({ quantity: Number.NaN, unitPrice: 10 })).toBe(false);
    expect(sugestaoValida({ quantity: 1, unitPrice: -1 })).toBe(false);
    expect(sugestaoValida({ quantity: 1, unitPrice: null })).toBe(true);
  });

  it("conta itens sem valor como a cotar e os envia com valor zero", () => {
    const itens = criarItensSugestao([sugestao(), sugestao({ description: "Limpeza", unitPrice: null })]);

    expect(resumoSelecionado(itens)).toEqual({ quantidade: 2, total: 880, aCotar: 1 });
    expect(paraPayload(itens[1])).toMatchObject({ unitPrice: 0, quoted: false });
  });

  it("monta a despesa como item comum, sem cotação e pendente", () => {
    expect(paraPayload(sugestao({ unitPrice: 220.456 }))).toEqual({
      group: "fixed",
      category: "Staff",
      description: "Seguranças",
      supplierId: null,
      quantity: 4,
      unitPrice: 220.46,
      responsible: null,
      quoted: false,
      paymentStatus: "pendente",
      notes: "4 seguranças por 6 horas",
    });
  });
});
