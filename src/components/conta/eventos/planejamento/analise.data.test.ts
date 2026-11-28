import { describe, expect, it } from "vitest";
import type { DespesaPlanejamento, LotePlanejamento } from "@/types/planejamento";
import { assinaturaPlanejamento, rotuloAcao } from "./analise.data";

const despesa = (overrides: Partial<DespesaPlanejamento> = {}): DespesaPlanejamento => ({
  id: "d1",
  group: "fixed",
  category: "Estrutura",
  description: "Palco",
  supplierId: null,
  supplierName: null,
  quantity: 1,
  unitPrice: 5000,
  amount: 5000,
  responsible: null,
  quoted: false,
  paymentStatus: "pendente",
  notes: null,
  dueDate: null,
  ...overrides,
});

const lote: LotePlanejamento = {
  id: "l1",
  batch: "1º lote",
  price: 40,
  quantity: 200,
  modality: "inteira",
  sequential: true,
};

describe("análise do planejamento", () => {
  it("dá o texto de cada ação e esconde a de despesa que não existe mais", () => {
    const despesas = [despesa()];

    expect(rotuloAcao({ type: "filter_not_quoted", expenseId: null }, despesas)).toBe("Ver itens sem cotação");
    expect(rotuloAcao({ type: "filter_to_pay", expenseId: null }, despesas)).toBe("Ver itens a pagar");
    expect(rotuloAcao({ type: "edit_lots", expenseId: null }, despesas)).toBe("Ajustar lotes");
    expect(rotuloAcao({ type: "edit_audience", expenseId: null }, despesas)).toBe("Ajustar público");
    expect(rotuloAcao({ type: "edit_expense", expenseId: "d1" }, despesas)).toBe('Abrir "Palco"');
    expect(rotuloAcao({ type: "edit_expense", expenseId: "d9" }, despesas)).toBeNull();
  });

  it("muda a assinatura quando uma despesa, um lote ou o público esperado mudam", () => {
    const base = assinaturaPlanejamento([despesa()], [lote], 300);

    expect(assinaturaPlanejamento([despesa()], [lote], 300)).toBe(base);
    expect(assinaturaPlanejamento([despesa({ quoted: true })], [lote], 300)).not.toBe(base);
    expect(assinaturaPlanejamento([despesa({ amount: 6000 })], [lote], 300)).not.toBe(base);
    expect(assinaturaPlanejamento([despesa(), despesa({ id: "d2" })], [lote], 300)).not.toBe(base);
    expect(assinaturaPlanejamento([despesa()], [{ ...lote, price: 45 }], 300)).not.toBe(base);
    expect(assinaturaPlanejamento([despesa()], [lote], 320)).not.toBe(base);
  });

  it("não muda a assinatura com a mesma lista em outra ordem nem com campos que não entram na análise", () => {
    const despesas = [despesa(), despesa({ id: "d2", description: "Som" })];
    const base = assinaturaPlanejamento(despesas, [lote], 300);

    expect(assinaturaPlanejamento([...despesas].reverse(), [lote], 300)).toBe(base);
    expect(assinaturaPlanejamento([despesa({ responsible: "Ana" }), despesas[1]], [lote], 300)).toBe(base);
  });
});
