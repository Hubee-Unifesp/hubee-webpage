/** Modalidade do ingresso de um lote (`ticket_type_modality` na `hubee-api`). */
export type ModalidadeLote = "inteira" | "meia" | "estudante" | "vip" | "cortesia";

/**
 * Lote de ingressos (`ticket-types`) como a tela de gestão do evento o exibe.
 * Espelha o `TicketTypeResponseDto` da `hubee-api` (GOL-210).
 */
export interface LoteIngresso {
  id: string;
  batch: string;
  modality: ModalidadeLote;
  description: string | null;
  price: number;
  quantity: number;
  /** Ingressos ainda disponíveis. `quantity - available` é o total já vendido. */
  available: number;
  /** ISO 8601. `null` quando o lote não tem início definido. */
  salesStartDate: string | null;
  /** ISO 8601. `null` quando o lote vende até o fim do evento. */
  salesEndDate: string | null;
  /** Lote (fila de vendas) a que esta categoria pertence. */
  batchId?: string;
  batchName?: string;
  batchState?: EstadoLote;
}

/** Situação do lote na fila de vendas, calculada pela `hubee-api`. */
export type EstadoLote = "on_sale" | "scheduled" | "waiting" | "sold_out" | "expired" | "closed";

/** `dated`: os lotes viram pelas datas; `manual`: o organizador encerra cada lote. */
export type ModoLotes = "dated" | "manual";

/** Lote do evento com as categorias (inteira, meia…) dentro. */
export interface LoteEvento {
  id: string;
  name: string;
  position: number;
  salesStartDate: string | null;
  salesEndDate: string | null;
  closedAt: string | null;
  state: EstadoLote;
  categorias: LoteIngresso[];
}

export interface LoteEventoPayload {
  name: string;
  salesStartDate: string | null;
  salesEndDate: string | null;
}

export interface CategoriaPayload {
  batchId: string;
  modality: ModalidadeLote;
  price: number;
  quantity: number;
  description: string | null;
}

/** Dados enviados ao criar ou editar um lote. */
export type LotePayload = Pick<
  LoteIngresso,
  "batch" | "modality" | "price" | "quantity" | "salesStartDate" | "salesEndDate"
> &
  Partial<Pick<LoteIngresso, "description" | "batchId">>;
