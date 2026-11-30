import type { EventTicketType } from "@/lib/api/events";

export interface LoteVigente {
  nome: string | null;
  situacao: "vendendo" | "agendado" | "encerrado" | "sem-lote";
  categorias: EventTicketType[];
}

/**
 * O público só vê o lote da vez: as categorias do lote que está vendendo ou que é
 * o próximo a abrir. Sem informação de lote (API antiga), mostra todas.
 */
export function loteVigente(ingressos: readonly EventTicketType[]): LoteVigente {
  if (!ingressos.some((ingresso) => ingresso.batchState)) {
    return { nome: null, situacao: "sem-lote", categorias: [...ingressos] };
  }
  const vigentes = ingressos.filter(
    (ingresso) => ingresso.batchState === "on_sale" || ingresso.batchState === "scheduled",
  );
  if (vigentes.length === 0) return { nome: null, situacao: "encerrado", categorias: [] };
  return {
    nome: vigentes[0].batchName,
    situacao: vigentes[0].batchState === "scheduled" ? "agendado" : "vendendo",
    categorias: vigentes,
  };
}

/** No cartão, o lote já aparece no título da seção: mostra só a categoria ("Meia"). */
export function nomeDaCategoria(ingresso: Pick<EventTicketType, "batch" | "batchName">): string {
  const prefixo = ingresso.batchName ? `${ingresso.batchName} - ` : null;
  return prefixo && ingresso.batch.startsWith(prefixo) ? ingresso.batch.slice(prefixo.length) : ingresso.batch;
}
