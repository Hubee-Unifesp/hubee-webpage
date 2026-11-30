import type { EstadoLote, LoteEvento, LoteIngresso, ModalidadeLote, ModoLotes } from "@/types/lote-ingresso";

export const MODALIDADE_LABEL: Record<ModalidadeLote, string> = {
  inteira: "Inteira",
  meia: "Meia-entrada",
  estudante: "Estudante",
  vip: "VIP",
  cortesia: "Cortesia",
};

export const MODALIDADES_OPCOES = (Object.keys(MODALIDADE_LABEL) as ModalidadeLote[]).map((value) => ({
  value,
  label: MODALIDADE_LABEL[value],
}));

export type StatusVendaLote = "a-venda" | "em-breve" | "encerrado" | "esgotado";

export const STATUS_VENDA_LABEL: Record<StatusVendaLote, string> = {
  "a-venda": "À venda",
  "em-breve": "Em breve",
  encerrado: "Encerrado",
  esgotado: "Esgotado",
};

export function getVendidos(lote: Pick<LoteIngresso, "quantity" | "available">): number {
  return Math.max(0, lote.quantity - lote.available);
}

export function getStatusVenda(lote: LoteIngresso, agora: Date = new Date()): StatusVendaLote {
  if (lote.available <= 0) return "esgotado";
  const inicio = lote.salesStartDate ? new Date(lote.salesStartDate).getTime() : null;
  const fim = lote.salesEndDate ? new Date(lote.salesEndDate).getTime() : null;
  if (inicio !== null && agora.getTime() < inicio) return "em-breve";
  if (fim !== null && agora.getTime() >= fim) return "encerrado";
  return "a-venda";
}

const dataFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function formatarData(iso: string): string {
  return dataFormatter.format(new Date(iso)).replace(",", " às").replace(/\./g, "");
}

/** Texto do período de vendas: "10 nov 2026 às 09:00 até 20 nov 2026 às 18:00". */
export function formatarJanelaVendas(lote: Pick<LoteIngresso, "salesStartDate" | "salesEndDate">): string {
  const { salesStartDate: inicio, salesEndDate: fim } = lote;
  if (inicio && fim) return `${formatarData(inicio)} até ${formatarData(fim)}`;
  if (inicio) return `A partir de ${formatarData(inicio)}`;
  if (fim) return `Até ${formatarData(fim)}`;
  return "Sem período definido";
}

export const numeroFormatter = new Intl.NumberFormat("pt-BR");

export const ESTADO_LOTE_LABEL: Record<EstadoLote, string> = {
  on_sale: "À venda",
  scheduled: "Agendado",
  waiting: "Na fila",
  sold_out: "Esgotado",
  expired: "Vencido",
  closed: "Encerrado",
};

export type TomEstadoLote = "ativo" | "espera" | "fechado";

export function tomEstadoLote(estado: EstadoLote): TomEstadoLote {
  if (estado === "on_sale" || estado === "scheduled") return "ativo";
  if (estado === "waiting") return "espera";
  return "fechado";
}

export function loteFechado(lote: Pick<LoteEvento, "state">): boolean {
  return tomEstadoLote(lote.state) === "fechado";
}

export function modalidadesLivres(lote: Pick<LoteEvento, "categorias">, manter?: ModalidadeLote): ModalidadeLote[] {
  const usadas = new Set(lote.categorias.map((categoria) => categoria.modality));
  return (Object.keys(MODALIDADE_LABEL) as ModalidadeLote[]).filter(
    (modalidade) => modalidade === manter || !usadas.has(modalidade),
  );
}

export function resumoDoLote(lote: Pick<LoteEvento, "categorias">): { vendidos: number; total: number } {
  return lote.categorias.reduce(
    (soma, categoria) => ({ vendidos: soma.vendidos + getVendidos(categoria), total: soma.total + categoria.quantity }),
    { vendidos: 0, total: 0 },
  );
}

export function proximoNomeDeLote(lotes: readonly Pick<LoteEvento, "name">[]): string {
  const usados = new Set(lotes.map((lote) => lote.name.trim().toLowerCase()));
  for (let numero = lotes.length + 1; numero < lotes.length + 50; numero += 1) {
    const nome = `${numero}º Lote`;
    if (!usados.has(nome.toLowerCase())) return nome;
  }
  return `Lote ${lotes.length + 1}`;
}

export function explicacaoEstado(lote: Pick<LoteEvento, "state" | "salesStartDate">, modo: ModoLotes): string {
  switch (lote.state) {
    case "on_sale":
      return modo === "manual"
        ? "Vendendo agora. Vira quando você encerrar ou quando todas as categorias esgotarem."
        : "Vendendo agora. Vira quando vencer ou quando todas as categorias esgotarem.";
    case "scheduled":
      return lote.salesStartDate ? `É o próximo a vender. Abre em ${formatarData(lote.salesStartDate)}.` : "É o próximo a vender.";
    case "waiting":
      return "Na fila: abre quando o lote anterior esgotar, vencer ou for encerrado.";
    case "sold_out":
      return "Todas as categorias esgotaram.";
    case "expired":
      return "A data de fim das vendas passou.";
    case "closed":
      return "Encerrado por você. Um lote encerrado não volta a vender.";
  }
}
