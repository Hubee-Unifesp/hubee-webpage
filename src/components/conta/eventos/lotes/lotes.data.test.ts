import { describe, expect, it } from "vitest";
import type { LoteEvento, LoteIngresso } from "@/types/lote-ingresso";
import {
  explicacaoEstado,
  formatarJanelaVendas,
  getStatusVenda,
  getVendidos,
  loteFechado,
  modalidadesLivres,
  proximoNomeDeLote,
  resumoDoLote,
  tomEstadoLote,
} from "./lotes.data";

const lote: LoteIngresso = {
  id: "1",
  batch: "1º Lote",
  modality: "inteira",
  description: null,
  price: 80,
  quantity: 100,
  available: 60,
  salesStartDate: "2026-11-10T12:00:00.000Z",
  salesEndDate: "2026-11-20T12:00:00.000Z",
};

describe("getVendidos", () => {
  it("é o total menos o disponível, nunca negativo", () => {
    expect(getVendidos(lote)).toBe(40);
    expect(getVendidos({ quantity: 5, available: 9 })).toBe(0);
  });
});

describe("getStatusVenda", () => {
  it("marca esgotado antes de qualquer outra regra", () => {
    expect(getStatusVenda({ ...lote, available: 0 }, new Date("2026-11-05T00:00:00Z"))).toBe("esgotado");
  });

  it("separa em breve, à venda e encerrado pela janela", () => {
    expect(getStatusVenda(lote, new Date("2026-11-09T12:00:00Z"))).toBe("em-breve");
    expect(getStatusVenda(lote, new Date("2026-11-15T12:00:00Z"))).toBe("a-venda");
    expect(getStatusVenda(lote, new Date("2026-11-20T12:00:00Z"))).toBe("encerrado");
  });

  it("sem janela, está sempre à venda", () => {
    expect(getStatusVenda({ ...lote, salesStartDate: null, salesEndDate: null })).toBe("a-venda");
  });
});

describe("formatarJanelaVendas", () => {
  it("descreve cada combinação de início e fim", () => {
    expect(formatarJanelaVendas({ salesStartDate: null, salesEndDate: null })).toBe("Sem período definido");
    expect(formatarJanelaVendas({ salesStartDate: lote.salesStartDate, salesEndDate: null })).toMatch(/^A partir de /);
    expect(formatarJanelaVendas({ salesStartDate: null, salesEndDate: lote.salesEndDate })).toMatch(/^Até /);
    expect(formatarJanelaVendas(lote)).toMatch(/ até /);
  });
});

describe("lotes em sequência", () => {
  const categoria = (modality: LoteIngresso["modality"], quantity = 100, available = 100): LoteIngresso => ({
    ...lote,
    id: modality,
    modality,
    quantity,
    available,
  });
  const loteEvento = (overrides: Partial<LoteEvento> = {}): LoteEvento => ({
    id: "b1",
    name: "1º Lote",
    position: 1,
    salesStartDate: null,
    salesEndDate: null,
    closedAt: null,
    state: "on_sale",
    categorias: [categoria("inteira", 100, 60), categoria("meia", 50, 50)],
    ...overrides,
  });

  it("separa lotes ativos, na fila e fechados", () => {
    expect(tomEstadoLote("on_sale")).toBe("ativo");
    expect(tomEstadoLote("scheduled")).toBe("ativo");
    expect(tomEstadoLote("waiting")).toBe("espera");
    expect(["sold_out", "expired", "closed"].map((estado) => loteFechado({ state: estado as LoteEvento["state"] }))).toEqual([
      true,
      true,
      true,
    ]);
  });

  it("oferece só as modalidades que o lote ainda não tem, mantendo a da categoria em edição", () => {
    expect(modalidadesLivres(loteEvento())).toEqual(["estudante", "vip", "cortesia"]);
    expect(modalidadesLivres(loteEvento(), "meia")).toEqual(["meia", "estudante", "vip", "cortesia"]);
  });

  it("soma vendidos e total do lote e sugere o próximo nome", () => {
    expect(resumoDoLote(loteEvento())).toEqual({ vendidos: 40, total: 150 });
    expect(proximoNomeDeLote([loteEvento(), loteEvento({ name: "2º Lote" })])).toBe("3º Lote");
  });

  it("explica cada situação conforme o modo", () => {
    expect(explicacaoEstado(loteEvento(), "manual")).toContain("Vira quando você encerrar");
    expect(explicacaoEstado(loteEvento(), "dated")).toContain("Vira quando vencer");
    expect(explicacaoEstado(loteEvento({ state: "closed" }), "manual")).toContain("não volta a vender");
  });
});
