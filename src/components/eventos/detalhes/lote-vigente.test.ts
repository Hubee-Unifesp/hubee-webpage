import { describe, expect, it } from "vitest";
import type { EventTicketType } from "@/lib/api/events";
import { loteVigente, nomeDaCategoria } from "./lote-vigente";

function ingresso(overrides: Partial<EventTicketType>): EventTicketType {
  return {
    id: "i",
    batch: "1º Lote - Inteira",
    price: 80,
    modality: "inteira",
    description: null,
    soldOut: false,
    saleStatus: "on-sale",
    salesStartDate: null,
    available: 10,
    batchName: "1º Lote",
    batchState: "on_sale",
    ...overrides,
  };
}

describe("loteVigente", () => {
  it("mostra só as categorias do lote da vez, com o nome do lote", () => {
    const vigente = loteVigente([
      ingresso({ id: "i1" }),
      ingresso({ id: "m1", modality: "meia", available: 0, saleStatus: "sold-out" }),
      ingresso({ id: "i2", batchName: "2º Lote", batchState: "waiting" }),
      ingresso({ id: "i0", batchName: "Pré-venda", batchState: "closed" }),
    ]);

    expect(vigente.nome).toBe("1º Lote");
    expect(vigente.situacao).toBe("vendendo");
    expect(vigente.categorias.map((categoria) => categoria.id)).toEqual(["i1", "m1"]);
  });

  it("avisa quando o lote da vez ainda vai abrir", () => {
    expect(loteVigente([ingresso({ batchState: "scheduled" })]).situacao).toBe("agendado");
  });

  it("diz que as vendas encerraram quando nenhum lote está na vez", () => {
    expect(
      loteVigente([ingresso({ batchState: "sold_out" }), ingresso({ id: "x", batchState: "expired" })]),
    ).toEqual({ nome: null, situacao: "encerrado", categorias: [] });
  });

  it("mostra tudo quando a API não informa os lotes", () => {
    const antigos = [ingresso({ batchState: null, batchName: null }), ingresso({ id: "b", batchState: null, batchName: null })];
    expect(loteVigente(antigos)).toEqual({ nome: null, situacao: "sem-lote", categorias: antigos });
  });
});

describe("nomeDaCategoria", () => {
  it("tira o nome do lote do rótulo da categoria", () => {
    expect(nomeDaCategoria({ batch: "1º Lote - Meia", batchName: "1º Lote" })).toBe("Meia");
    expect(nomeDaCategoria({ batch: "VIP", batchName: "VIP" })).toBe("VIP");
    expect(nomeDaCategoria({ batch: "Pista", batchName: null })).toBe("Pista");
  });
});
