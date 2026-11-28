import type {
  AcaoInsight,
  DespesaPlanejamento,
  LotePlanejamento,
  SeveridadeInsight,
  TipoAcaoInsight,
} from "@/types/planejamento";

export const SEVERIDADES: Record<SeveridadeInsight, { rotulo: string }> = {
  critical: { rotulo: "Crítico" },
  warning: { rotulo: "Atenção" },
  info: { rotulo: "Informação" },
};

const ROTULO_ACAO: Record<Exclude<TipoAcaoInsight, "edit_expense">, string> = {
  filter_not_quoted: "Ver itens sem cotação",
  filter_to_pay: "Ver itens a pagar",
  edit_lots: "Ajustar lotes",
  edit_audience: "Ajustar público",
};

/** Texto do botão da ação, ou `null` quando a despesa citada não existe mais. */
export function rotuloAcao(acao: AcaoInsight, despesas: readonly DespesaPlanejamento[]): string | null {
  if (acao.type !== "edit_expense") return ROTULO_ACAO[acao.type];
  const despesa = despesas.find((item) => item.id === acao.expenseId);
  return despesa ? `Abrir "${despesa.description}"` : null;
}

/**
 * Resume o que a análise considera: despesas, lotes e público esperado. Quando muda depois da
 * análise, a página avisa que ela pode estar desatualizada.
 */
export function assinaturaPlanejamento(
  despesas: readonly DespesaPlanejamento[],
  lotes: readonly LotePlanejamento[],
  publicoEsperado: number | null,
): string {
  return JSON.stringify([
    publicoEsperado,
    despesas
      .map((item) => [item.id, item.group, item.category, item.amount, item.quoted, item.paymentStatus, item.dueDate])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    lotes.map((lote) => [lote.id, lote.price, lote.quantity, lote.modality]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
  ]);
}

export function formatarHorario(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
