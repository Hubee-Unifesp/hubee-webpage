import type { DespesaPlanejamentoPayload, GrupoDespesa, SugestaoDespesa } from "@/types/planejamento";
import { arredondar, calcularValorFinal, GRUPOS_DESPESA } from "./planejamento.data";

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

const chaveDescricao = (descricao: string) =>
  descricao.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

export function criarItensSugestao(
  sugestoes: readonly SugestaoDespesa[],
  anteriores: readonly ItemSugestao[] = [],
): ItemSugestao[] {
  const desmarcados = new Set(
    anteriores.filter((item) => !item.selecionado).map((item) => chaveDescricao(item.description)),
  );
  return sugestoes.map((sugestao, index) => ({
    ...sugestao,
    chave: `sugestao-${index}-${chaveDescricao(sugestao.description)}`,
    selecionado: !desmarcados.has(chaveDescricao(sugestao.description)),
  }));
}

export function paraItemEntrevista(item: ItemSugestao): SugestaoDespesa {
  return {
    description: item.description,
    group: item.group,
    category: item.category,
    quantity: Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 1,
    unitPrice: item.unitPrice !== null && Number.isFinite(item.unitPrice) && item.unitPrice >= 0 ? item.unitPrice : null,
    notes: item.notes,
    topic: item.topic,
  };
}

export function aCotar(item: Pick<SugestaoDespesa, "unitPrice">): boolean {
  return item.unitPrice === null;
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
  return calcularValorFinal(item.quantity, item.unitPrice ?? 0);
}

export function resumoSelecionado(itens: readonly ItemSugestao[]): { quantidade: number; total: number; aCotar: number } {
  const selecionados = itens.filter((item) => item.selecionado);
  return {
    quantidade: selecionados.length,
    total: arredondar(selecionados.reduce((soma, item) => soma + valorSugestao(item), 0)),
    aCotar: selecionados.filter(aCotar).length,
  };
}

export function estadoCategoria(itens: readonly ItemSugestao[]): boolean | "indeterminate" {
  const marcados = itens.filter((item) => item.selecionado).length;
  if (marcados === 0) return false;
  return marcados === itens.length ? true : "indeterminate";
}

export function sugestaoValida(item: Pick<SugestaoDespesa, "quantity" | "unitPrice">): boolean {
  const quantidadeValida = Number.isFinite(item.quantity) && item.quantity > 0;
  const valorValido = item.unitPrice === null || (Number.isFinite(item.unitPrice) && item.unitPrice >= 0);
  return quantidadeValida && valorValido;
}

export function paraPayload(item: SugestaoDespesa): DespesaPlanejamentoPayload {
  return {
    group: item.group,
    category: item.category,
    description: item.description,
    supplierId: null,
    quantity: arredondar(item.quantity),
    unitPrice: arredondar(item.unitPrice ?? 0),
    responsible: null,
    quoted: false,
    paymentStatus: "pendente",
    notes: item.notes,
  };
}
