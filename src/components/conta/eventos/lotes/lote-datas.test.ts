import { describe, expect, it } from "vitest";
import { toDateTimeLocal } from "@/lib/validations/event.schema";
import {
  ajustarFimAoInicio,
  atalhosFimVendas,
  atalhosInicioVendas,
  descreverDuracao,
  fimDoLoteAnterior,
  type ContextoDatasLote,
} from "./lote-datas";

const local = (valor: string) => toDateTimeLocal(new Date(valor).toISOString());

const contexto: ContextoDatasLote = {
  inicioEvento: new Date(2026, 11, 20, 20, 0).toISOString(),
  fimEvento: new Date(2026, 11, 21, 4, 0).toISOString(),
  inicioVendasEvento: new Date(2026, 10, 1, 9, 0).toISOString(),
  lotes: [
    { id: "lote-1", salesEndDate: new Date(2026, 10, 15, 23, 59).toISOString() },
    { id: "lote-2", salesEndDate: null },
  ],
};

const agora = new Date(2026, 9, 10, 14, 30);

describe("atalhosInicioVendas", () => {
  it("oferece o início das vendas do evento, o fim do lote anterior e agora", () => {
    expect(atalhosInicioVendas(contexto, null, agora)).toEqual([
      { rotulo: "Início das vendas do evento", valor: "2026-11-01T09:00" },
      { rotulo: "Quando o lote anterior fechar", valor: "2026-11-15T23:59" },
      { rotulo: "Agora", valor: "2026-10-10T14:30" },
    ]);
  });

  it("não usa o próprio lote como lote anterior na edição", () => {
    expect(fimDoLoteAnterior(contexto, "lote-1")).toBeNull();
    expect(atalhosInicioVendas(contexto, "lote-1", agora).map((atalho) => atalho.rotulo)).toEqual([
      "Início das vendas do evento",
      "Agora",
    ]);
  });

  it("sem contexto, sobra só agora", () => {
    expect(atalhosInicioVendas(undefined, null, agora)).toEqual([{ rotulo: "Agora", valor: "2026-10-10T14:30" }]);
  });

  it("esconde atalhos que caem depois do fim do evento", () => {
    const depois = new Date(2026, 11, 22, 10, 0);
    expect(atalhosInicioVendas(contexto, null, depois).map((atalho) => atalho.rotulo)).not.toContain("Agora");
  });
});

describe("atalhosFimVendas", () => {
  it("conta a partir do início do lote e para no início do evento", () => {
    expect(atalhosFimVendas("2026-11-01T09:00", contexto, agora)).toEqual([
      { rotulo: "1 semana depois", valor: "2026-11-08T09:00" },
      { rotulo: "1 mês depois", valor: "2026-12-01T09:00" },
      { rotulo: "Até o início do evento", valor: "2026-12-20T20:00" },
    ]);
  });

  it("sem início, conta a partir de agora", () => {
    expect(atalhosFimVendas("", undefined, agora)).toEqual([
      { rotulo: "Em 1 semana", valor: "2026-10-17T14:30" },
      { rotulo: "Em 1 mês", valor: "2026-11-10T14:30" },
    ]);
  });

  it("descarta atalhos depois do fim do evento ou antes do início do lote", () => {
    expect(atalhosFimVendas("2026-12-18T09:00", contexto, agora)).toEqual([
      { rotulo: "Até o início do evento", valor: "2026-12-20T20:00" },
    ]);
  });

  it("não passa para o mês seguinte em meses mais curtos", () => {
    expect(atalhosFimVendas("2027-01-31T10:00", undefined, agora)[1]).toEqual({
      rotulo: "1 mês depois",
      valor: "2027-02-28T10:00",
    });
  });
});

describe("ajustarFimAoInicio", () => {
  it("mantém o fim quando ele continua depois do início", () => {
    expect(ajustarFimAoInicio("2026-11-02T09:00", "2026-11-01T09:00", "2026-11-10T09:00", contexto)).toBe(
      "2026-11-10T09:00",
    );
  });

  it("preserva a duração do lote quando o início passa do fim", () => {
    expect(ajustarFimAoInicio("2026-11-20T09:00", "2026-11-01T09:00", "2026-11-08T09:00", contexto)).toBe(
      "2026-11-27T09:00",
    );
  });

  it("usa 1 mês quando não havia duração válida", () => {
    expect(ajustarFimAoInicio("2026-10-20T09:00", "", "2026-10-15T09:00", contexto)).toBe("2026-11-20T09:00");
  });

  it("limita ao fim do evento", () => {
    expect(ajustarFimAoInicio("2026-12-15T09:00", "", "2026-12-01T09:00", contexto)).toBe(local(contexto.fimEvento!));
  });

  it("não mexe em campos vazios", () => {
    expect(ajustarFimAoInicio("2026-11-20T09:00", "", "", contexto)).toBe("");
    expect(ajustarFimAoInicio("", "2026-11-01T09:00", "2026-11-08T09:00", contexto)).toBe("2026-11-08T09:00");
  });
});

describe("descreverDuracao", () => {
  it("descreve em dias ou horas", () => {
    expect(descreverDuracao("2026-11-01T09:00", "2026-12-01T09:00")).toBe("Lote à venda por 30 dias.");
    expect(descreverDuracao("2026-11-01T09:00", "2026-11-02T09:00")).toBe("Lote à venda por 1 dia.");
    expect(descreverDuracao("2026-11-01T09:00", "2026-11-01T14:00")).toBe("Lote à venda por 5 horas.");
    expect(descreverDuracao("2026-11-01T09:00", "2026-11-01T08:00")).toBeNull();
  });
});
