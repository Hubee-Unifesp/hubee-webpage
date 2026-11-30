import { describe, expect, it } from "vitest";
import type { DespesaPlanejamento, ParcelaDespesa } from "@/types/planejamento";
import {
  agruparPorDia,
  chaveDia,
  diasAteEvento,
  montarMarcos,
  proximosMarcos,
  semanasDoMes,
  sugestoesPorRegra,
} from "./calendario.data";

const local = (ano: number, mes: number, dia: number, hora = 12) => new Date(ano, mes - 1, dia, hora).toISOString();
const hoje = new Date(2026, 10, 30, 9);

const evento = {
  name: "Calourada",
  startDate: local(2027, 1, 23, 20),
  endDate: local(2027, 1, 24, 2),
  salesStartDate: local(2026, 12, 5, 10),
};

function despesa(overrides: Partial<DespesaPlanejamento> = {}): DespesaPlanejamento {
  return {
    id: "som",
    group: "fixed",
    category: "Estrutura",
    description: "Som e luz",
    supplierId: null,
    supplierName: null,
    quantity: 1,
    unitPrice: 3500,
    amount: 3500,
    responsible: null,
    quoted: true,
    paymentStatus: "pendente",
    notes: null,
    dueDate: null,
    ...overrides,
  };
}

function parcela(overrides: Partial<ParcelaDespesa> = {}): ParcelaDespesa {
  return {
    id: "p1",
    expenseId: "som",
    expenseDescription: "Som e luz",
    expenseGroup: "fixed",
    expenseCategory: "Estrutura",
    supplierName: null,
    dueDate: local(2027, 1, 10),
    amount: 1000,
    status: "pendente",
    paidBy: null,
    paymentMethod: null,
    ...overrides,
  };
}

describe("semanasDoMes", () => {
  it("começa na segunda-feira e cobre o mês inteiro", () => {
    const semanas = semanasDoMes(2026, 11);

    expect(semanas[0][0].chave).toBe("2026-11-30");
    expect(semanas[0][1]).toMatchObject({ chave: "2026-12-01", doMes: true });
    expect(semanas.at(-1)?.some((dia) => dia.chave === "2026-12-31")).toBe(true);
    expect(semanas.every((semana) => semana.length === 7)).toBe(true);
  });
});

describe("montarMarcos", () => {
  it("marca os dias do evento, o início das vendas, os lotes e as parcelas na ordem do dia", () => {
    const marcos = montarMarcos({
      evento,
      lotes: [{ id: "l1", batch: "1º Lote", salesStartDate: null, salesEndDate: local(2026, 12, 19, 23) }],
      despesas: [],
      parcelas: [parcela(), parcela({ id: "p2", dueDate: local(2026, 11, 20), status: "pago", amount: 1200 })],
      hoje,
    });
    const porDia = agruparPorDia(marcos);

    expect(porDia.get("2027-01-23")?.[0]).toMatchObject({ tipo: "evento", titulo: "Calourada começa" });
    expect(porDia.get("2027-01-24")?.[0].titulo).toBe("Calourada · dia 2");
    expect(porDia.get("2026-12-05")?.[0].titulo).toBe("Início das vendas");
    expect(porDia.get("2026-12-19")?.[0].titulo).toBe("1º Lote encerra");
    expect(porDia.get("2027-01-10")?.[0]).toMatchObject({ tipo: "parcela", valor: 1000, tom: "pendente" });
    expect(porDia.get("2026-11-20")?.[0].tom).toBe("pago");
  });

  it("marca parcela vencida e não paga como atrasada", () => {
    const [marco] = montarMarcos({
      evento,
      lotes: [],
      despesas: [],
      parcelas: [parcela({ dueDate: local(2026, 11, 25) })],
      hoje,
    }).filter((item) => item.tipo === "parcela");

    expect(marco.tom).toBe("atrasado");
  });

  it("põe as sugestões da IA no dia sugerido com a ação de agendar a parcela", () => {
    const marco = montarMarcos({
      evento,
      lotes: [],
      despesas: [],
      parcelas: [],
      sugestoesIa: [
        { date: "2026-12-10", kind: "pay", title: "Pagar sinal do som", detail: "", expenseId: "som", amount: 1000 },
      ],
      hoje,
    }).find((item) => item.tipo === "ia");

    expect(marco).toMatchObject({ dia: "2026-12-10", acao: { tipo: "agendar-ia", despesaId: "som", valor: 1000 } });
  });
});

describe("sugestoesPorRegra", () => {
  it("sugere fechar cotações 30 dias antes, agendar o que falta e confirmar fornecedores uma semana antes", () => {
    const sugestoes = sugestoesPorRegra({
      evento,
      lotes: [],
      despesas: [
        despesa(),
        despesa({ id: "banda", description: "Banda", quoted: false, amount: 2500, unitPrice: 2500 }),
        despesa({ id: "dj", description: "DJ", paymentStatus: "pago", amount: 1200 }),
      ],
      parcelas: [parcela()],
      hoje,
    });

    expect(sugestoes.map((sugestao) => [sugestao.id, sugestao.dia])).toEqual([
      ["regra-cotacao", "2026-12-24"],
      ["regra-agendar", "2026-11-30"],
      ["regra-confirmar", "2027-01-16"],
    ]);
    expect(sugestoes[1].acao).toEqual({
      tipo: "agendar",
      despesas: [
        { id: "som", descricao: "Som e luz", restante: 2500 },
        { id: "banda", descricao: "Banda", restante: 2500 },
      ],
    });
  });

  it("avisa parcelas atrasadas hoje e não sugere nada depois que o evento passou", () => {
    const atrasada = sugestoesPorRegra({
      evento,
      lotes: [],
      despesas: [],
      parcelas: [parcela({ dueDate: local(2026, 11, 25) })],
      hoje,
    });
    expect(atrasada).toEqual([expect.objectContaining({ id: "regra-atrasadas", dia: "2026-11-30", tom: "atrasado" })]);

    expect(sugestoesPorRegra({ evento, lotes: [], despesas: [despesa({ quoted: false })], parcelas: [], hoje: new Date(2027, 1, 1) })).toEqual([]);
  });
});

describe("agenda", () => {
  it("lista só os próximos itens que ainda não foram pagos e conta os dias até o evento", () => {
    const marcos = montarMarcos({
      evento,
      lotes: [],
      despesas: [],
      parcelas: [parcela({ status: "pago", dueDate: local(2026, 12, 2) }), parcela({ id: "p2", dueDate: local(2026, 12, 3) })],
      hoje,
    });

    expect(proximosMarcos(marcos, hoje).map((marco) => marco.dia)).toEqual(["2026-12-03", "2026-12-05", "2027-01-23", "2027-01-24"]);
    expect(diasAteEvento(evento, hoje)).toBe(54);
    expect(chaveDia(hoje)).toBe("2026-11-30");
  });
});
