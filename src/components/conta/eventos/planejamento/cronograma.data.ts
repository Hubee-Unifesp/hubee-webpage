import type { DespesaPlanejamento, ParcelaDespesa } from "@/types/planejamento";
import { arredondar } from "./planejamento.data";

function inicioDoDia(data: Date): Date {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate());
}

export function estaAtrasada(parcela: Pick<ParcelaDespesa, "dueDate" | "status">, hoje: Date = new Date()): boolean {
  if (parcela.status === "pago" || parcela.status === "cancelado") return false;
  if (parcela.status === "atrasado") return true;
  return inicioDoDia(new Date(parcela.dueDate)).getTime() < inicioDoDia(hoje).getTime();
}

export function totaisDoCronograma(parcelas: readonly ParcelaDespesa[], hoje: Date = new Date()) {
  const ativas = parcelas.filter((parcela) => parcela.status !== "cancelado");
  const total = arredondar(ativas.reduce((soma, parcela) => soma + parcela.amount, 0));
  const pago = arredondar(ativas.filter((parcela) => parcela.status === "pago").reduce((soma, parcela) => soma + parcela.amount, 0));
  const atrasadas = ativas.filter((parcela) => estaAtrasada(parcela, hoje));
  return {
    total,
    pago,
    aPagar: arredondar(total - pago),
    atrasado: arredondar(atrasadas.reduce((soma, parcela) => soma + parcela.amount, 0)),
    quantidadeAtrasadas: atrasadas.length,
  };
}

export function valorDisponivel(
  despesa: Pick<DespesaPlanejamento, "id" | "amount">,
  parcelas: readonly ParcelaDespesa[],
  ignorarParcelaId?: string,
): number {
  const usado = parcelas
    .filter((parcela) => parcela.expenseId === despesa.id && parcela.status !== "cancelado" && parcela.id !== ignorarParcelaId)
    .reduce((soma, parcela) => soma + Math.round(parcela.amount * 100), 0);
  return Math.max(0, Math.round(despesa.amount * 100) - usado) / 100;
}

export function paraDataInput(iso: string): string {
  const data = new Date(iso);
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${data.getFullYear()}-${mes}-${dia}`;
}

export function deDataInput(valor: string): string {
  const [ano, mes, dia] = valor.split("-").map(Number);
  return new Date(ano, mes - 1, dia, 12).toISOString();
}
