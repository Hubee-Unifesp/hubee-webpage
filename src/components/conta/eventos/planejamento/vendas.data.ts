import type { LoteSugerido } from "@/lib/lotes-sugeridos";
import type { LoteIngresso } from "@/types/lote-ingresso";
import type { LotePlanejamento } from "@/types/planejamento";
import { arredondar, calcularIndicadores } from "./planejamento.data";

export interface ResumoVendas {
  vendidos: number;
  receita: number;
  aVenda: number;
}

export function resumirVendas(lotes: readonly Pick<LoteIngresso, "price" | "quantity" | "available">[]): ResumoVendas {
  let vendidos = 0;
  let receitaCentavos = 0;
  let aVenda = 0;
  for (const lote of lotes) {
    const vendidosLote = Math.max(0, lote.quantity - lote.available);
    vendidos += vendidosLote;
    receitaCentavos += Math.round(lote.price * 100) * vendidosLote;
    aVenda += Math.max(0, lote.quantity);
  }
  return { vendidos, receita: receitaCentavos / 100, aVenda };
}

export type CoberturaLotes =
  | { tipo: "sem-despesas" }
  | { tipo: "sem-lotes"; despesaTotal: number }
  | { tipo: "cobre"; despesaTotal: number; ingressos: number; capacidade: number; lote: string | null }
  | { tipo: "nao-cobre"; despesaTotal: number; receitaMaxima: number; falta: number; capacidade: number };

function cobreComPublico(lotes: readonly LotePlanejamento[], despesaTotal: number, publico: number): boolean {
  return (calcularIndicadores(lotes, despesaTotal, publico).profit ?? -1) >= 0;
}

export function coberturaDosLotes(lotes: readonly LotePlanejamento[], despesaTotal: number): CoberturaLotes {
  if (despesaTotal <= 0) return { tipo: "sem-despesas" };
  const capacidade = lotes.reduce((soma, lote) => soma + Math.max(0, lote.quantity), 0);
  if (lotes.length === 0 || capacidade === 0) return { tipo: "sem-lotes", despesaTotal };

  const receitaMaxima = calcularIndicadores(lotes, despesaTotal, capacidade).revenue ?? 0;
  if (!cobreComPublico(lotes, despesaTotal, capacidade)) {
    return {
      tipo: "nao-cobre",
      despesaTotal,
      receitaMaxima,
      falta: arredondar(despesaTotal - receitaMaxima),
      capacidade,
    };
  }

  let minimo = 1;
  let maximo = capacidade;
  while (minimo < maximo) {
    const meio = Math.floor((minimo + maximo) / 2);
    if (cobreComPublico(lotes, despesaTotal, meio)) maximo = meio;
    else minimo = meio + 1;
  }
  return {
    tipo: "cobre",
    despesaTotal,
    ingressos: minimo,
    capacidade,
    lote: calcularIndicadores(lotes, despesaTotal, minimo).breakEvenBatch,
  };
}

export type ProgressoEquilibrio =
  | { tipo: "sem-despesas"; receita: number }
  | { tipo: "pago"; receita: number; despesaTotal: number; sobra: number }
  | { tipo: "em-andamento"; receita: number; despesaTotal: number; falta: number; percentual: number };

export function progressoEquilibrio(receita: number, despesaTotal: number): ProgressoEquilibrio {
  if (despesaTotal <= 0) return { tipo: "sem-despesas", receita };
  if (receita >= despesaTotal) {
    return { tipo: "pago", receita, despesaTotal, sobra: arredondar(receita - despesaTotal) };
  }
  return {
    tipo: "em-andamento",
    receita,
    despesaTotal,
    falta: arredondar(despesaTotal - receita),
    percentual: Math.floor((receita / despesaTotal) * 100),
  };
}

export const PASSO_PRECO_SUGERIDO = 5;

export function precoMinimoPorPessoa(despesaTotal: number, publico: number | null): number | null {
  if (despesaTotal <= 0 || !publico || publico <= 0) return null;
  return arredondar(despesaTotal / publico);
}

/**
 * Lote que fecha a conta do plano: com o público esperado ainda sem ingresso, o preço cobre o que falta
 * das despesas, arredondado para cima em múltiplos de R$ 5. `null` quando os lotes atuais já pagam o evento
 * ou faltam dados (despesas ou público esperado).
 */
export function sugerirLoteDoPlano(
  lotes: readonly LotePlanejamento[],
  despesaTotal: number,
  publicoEsperado: number | null,
): LoteSugerido | null {
  if (despesaTotal <= 0 || !publicoEsperado || publicoEsperado <= 0) return null;

  const capacidade = lotes.reduce((soma, lote) => soma + Math.max(0, lote.quantity), 0);
  const receitaAtual = calcularIndicadores(lotes, despesaTotal, capacidade).revenue ?? 0;
  const faltaReceita = despesaTotal - receitaAtual;
  if (faltaReceita <= 0) return null;

  const quantidade = Math.max(publicoEsperado - capacidade, 0) || publicoEsperado;
  const preco = Math.ceil(faltaReceita / quantidade / PASSO_PRECO_SUGERIDO) * PASSO_PRECO_SUGERIDO;

  return {
    batch: `${lotes.length + 1}º Lote`,
    modality: "inteira",
    price: preco,
    quantity: quantidade,
  };
}
