import type { DespesaPlanejamentoPayload, GrupoDespesa, SugestaoDespesa } from "@/types/planejamento";
import { arredondar, calcularValorFinal, GRUPOS_DESPESA } from "./planejamento.data";

export const OBSERVACOES_SUGESTOES_MAX = 1000;

export interface ItemSugestao extends SugestaoDespesa {
  chave: string;
  selecionado: boolean;
}

export interface CategoriaSugestoes {
  chave: string;
  category: string;
  itens: ItemSugestao[];
}

export interface GrupoSugestoes {
  grupo: GrupoDespesa;
  label: string;
  categorias: CategoriaSugestoes[];
}

export function criarItensSugestao(sugestoes: readonly SugestaoDespesa[]): ItemSugestao[] {
  return sugestoes.map((sugestao, index) => ({ ...sugestao, chave: `sugestao-${index}`, selecionado: true }));
}

export function chaveCategoria(grupo: GrupoDespesa, categoria: string): string {
  return `${grupo}:${categoria}`;
}

export function agruparSugestoes(itens: readonly ItemSugestao[]): GrupoSugestoes[] {
  return GRUPOS_DESPESA.flatMap(({ id: grupo, label }) => {
    const categorias = new Map<string, CategoriaSugestoes>();
    for (const item of itens) {
      if (item.group !== grupo) continue;
      const chave = chaveCategoria(grupo, item.category);
      const categoria = categorias.get(chave) ?? { chave, category: item.category, itens: [] };
      categoria.itens.push(item);
      categorias.set(chave, categoria);
    }
    return categorias.size > 0 ? [{ grupo, label, categorias: [...categorias.values()] }] : [];
  });
}

export function valorSugestao(item: Pick<SugestaoDespesa, "quantity" | "unitPrice">): number {
  return calcularValorFinal(item.quantity, item.unitPrice);
}

export function resumoSelecionado(itens: readonly ItemSugestao[]): { quantidade: number; total: number } {
  const selecionados = itens.filter((item) => item.selecionado);
  return {
    quantidade: selecionados.length,
    total: arredondar(selecionados.reduce((soma, item) => soma + valorSugestao(item), 0)),
  };
}

export function estadoCategoria(itens: readonly ItemSugestao[]): boolean | "indeterminate" {
  const marcados = itens.filter((item) => item.selecionado).length;
  if (marcados === 0) return false;
  return marcados === itens.length ? true : "indeterminate";
}

export function sugestaoValida(item: Pick<SugestaoDespesa, "quantity" | "unitPrice">): boolean {
  return Number.isFinite(item.quantity) && item.quantity > 0 && Number.isFinite(item.unitPrice) && item.unitPrice >= 0;
}

export function paraPayload(item: SugestaoDespesa): DespesaPlanejamentoPayload {
  return {
    group: item.group,
    category: item.category,
    description: item.description,
    supplierId: null,
    quantity: arredondar(item.quantity),
    unitPrice: arredondar(item.unitPrice),
    responsible: null,
    quoted: false,
    paymentStatus: "pendente",
    notes: item.notes,
  };
}
