import { describe, expect, it } from "vitest";
import type { LotePlanejamento } from "@/types/planejamento";
import {
  coberturaDosLotes,
  precoMinimoPorPessoa,
  progressoEquilibrio,
  resumirVendas,
  sugerirLoteDoPlano,
} from "./vendas.data";

function lote(id: string, price: number, quantity: number, sequential = true): LotePlanejamento {
  return { id, batch: `Lote ${id}`, price, quantity, modality: "inteira", sequential };
}

describe("resumirVendas", () => {
  it("soma vendidos, receita e ingressos à venda", () => {
    expect(
      resumirVendas([
        { price: 50, quantity: 100, available: 40 },
        { price: 70.5, quantity: 50, available: 48 },
      ]),
    ).toEqual({ vendidos: 62, receita: 3141, aVenda: 150 });
  });

  it("ignora saldo maior que a quantidade", () => {
    expect(resumirVendas([{ price: 50, quantity: 10, available: 12 }])).toEqual({ vendidos: 0, receita: 0, aVenda: 10 });
  });
});

describe("coberturaDosLotes", () => {
  it("avisa quando não há despesas", () => {
    expect(coberturaDosLotes([lote("1", 50, 100)], 0)).toEqual({ tipo: "sem-despesas" });
  });

  it("avisa quando não há lotes à venda", () => {
    expect(coberturaDosLotes([lote("1", 50, 0)], 1000)).toEqual({ tipo: "sem-lotes", despesaTotal: 1000 });
  });

  it("acha quantos ingressos pagam o evento seguindo a fila de lotes", () => {
    expect(coberturaDosLotes([lote("1", 50, 10), lote("2", 100, 20)], 1500)).toEqual({
      tipo: "cobre",
      despesaTotal: 1500,
      ingressos: 20,
      capacidade: 30,
      lote: "Lote 2",
    });
  });

  it("mostra quanto falta quando nem vendendo tudo os lotes pagam", () => {
    expect(coberturaDosLotes([lote("1", 50, 10)], 800)).toEqual({
      tipo: "nao-cobre",
      despesaTotal: 800,
      receitaMaxima: 500,
      falta: 300,
      capacidade: 10,
    });
  });
});

describe("progressoEquilibrio", () => {
  it("calcula o percentual da receita sobre as despesas", () => {
    expect(progressoEquilibrio(750, 1000)).toEqual({
      tipo: "em-andamento",
      receita: 750,
      despesaTotal: 1000,
      falta: 250,
      percentual: 75,
    });
  });

  it("marca o evento como pago quando a receita alcança as despesas", () => {
    expect(progressoEquilibrio(1200, 1000)).toEqual({ tipo: "pago", receita: 1200, despesaTotal: 1000, sobra: 200 });
  });

  it("não calcula progresso sem despesas", () => {
    expect(progressoEquilibrio(300, 0)).toEqual({ tipo: "sem-despesas", receita: 300 });
  });
});

describe("precoMinimoPorPessoa", () => {
  it("divide as despesas pelo público esperado", () => {
    expect(precoMinimoPorPessoa(4200, 80)).toBe(52.5);
  });

  it("precisa de despesas e público", () => {
    expect(precoMinimoPorPessoa(0, 80)).toBeNull();
    expect(precoMinimoPorPessoa(4200, null)).toBeNull();
  });
});

describe("sugerirLoteDoPlano", () => {
  it("sugere o primeiro lote para o público esperado", () => {
    expect(sugerirLoteDoPlano([], 4200, 80)).toEqual({ batch: "1º Lote", modality: "inteira", price: 55, quantity: 80 });
  });

  it("cobre o que falta com o público que ainda não tem ingresso", () => {
    expect(sugerirLoteDoPlano([lote("1", 40, 50)], 4200, 80)).toEqual({
      batch: "2º Lote",
      modality: "inteira",
      price: 75,
      quantity: 30,
    });
  });

  it("não sugere nada quando os lotes já pagam o evento", () => {
    expect(sugerirLoteDoPlano([lote("1", 60, 100)], 4200, 80)).toBeNull();
  });

  it("precisa do público esperado", () => {
    expect(sugerirLoteDoPlano([], 4200, null)).toBeNull();
  });
});
