import { apiClient } from "./apiClient";
import type {
  CategoriaPayload,
  EstadoLote,
  LoteEvento,
  LoteEventoPayload,
  LoteIngresso,
  LotePayload,
  ModalidadeLote,
  ModoLotes,
} from "@/types/lote-ingresso";

/** Lote como a `hubee-api` devolve (`TicketTypeResponseDto`). */
export interface ApiLote {
  id: string;
  batch: string;
  modality: ModalidadeLote;
  description?: string | null;
  price: number | string;
  quantity: number;
  available: number;
  salesStartDate: string | null;
  salesEndDate: string | null;
  batchId?: string;
  batchName?: string;
  batchState?: EstadoLote;
}

export function toLoteIngresso(lote: ApiLote): LoteIngresso {
  return {
    id: lote.id,
    batch: lote.batch,
    modality: lote.modality,
    description: lote.description ?? null,
    price: Number(lote.price),
    quantity: lote.quantity,
    available: lote.available,
    salesStartDate: lote.salesStartDate ?? null,
    salesEndDate: lote.salesEndDate ?? null,
    ...(lote.batchId ? { batchId: lote.batchId } : {}),
    ...(lote.batchName ? { batchName: lote.batchName } : {}),
    ...(lote.batchState ? { batchState: lote.batchState } : {}),
  };
}

const lotesUrl = (eventoId: string) => `/events/${eventoId}/ticket-types`;

export async function getLotes(eventoId: string): Promise<LoteIngresso[]> {
  const { data } = await apiClient.get<ApiLote[]>(lotesUrl(eventoId));
  return data.map(toLoteIngresso);
}

export async function createLote(eventoId: string, payload: LotePayload): Promise<LoteIngresso> {
  const { data } = await apiClient.post<ApiLote>(lotesUrl(eventoId), payload);
  return toLoteIngresso(data);
}

/** O payload vai completo: `null` nas datas de venda apaga a janela gravada. */
export async function updateLote(eventoId: string, loteId: string, payload: LotePayload): Promise<LoteIngresso> {
  const { data } = await apiClient.patch<ApiLote>(`${lotesUrl(eventoId)}/${loteId}`, payload);
  return toLoteIngresso(data);
}

export async function deleteLote(eventoId: string, loteId: string): Promise<void> {
  await apiClient.delete(`${lotesUrl(eventoId)}/${loteId}`);
}

interface ApiLoteEvento {
  id: string;
  name: string;
  position: number;
  salesStartDate: string | null;
  salesEndDate: string | null;
  closedAt: string | null;
  state: EstadoLote;
  categories: ApiLote[];
}

function toLoteEvento(lote: ApiLoteEvento): LoteEvento {
  return {
    id: lote.id,
    name: lote.name,
    position: lote.position,
    salesStartDate: lote.salesStartDate ?? null,
    salesEndDate: lote.salesEndDate ?? null,
    closedAt: lote.closedAt ?? null,
    state: lote.state,
    categorias: (lote.categories ?? []).map(toLoteIngresso),
  };
}

const lotesEventoUrl = (eventoId: string) => `/events/${eventoId}/batches`;

export async function getLotesDoEvento(eventoId: string): Promise<{ modo: ModoLotes; lotes: LoteEvento[] }> {
  const { data } = await apiClient.get<{ mode: ModoLotes; batches: ApiLoteEvento[] }>(lotesEventoUrl(eventoId));
  return { modo: data.mode, lotes: data.batches.map(toLoteEvento) };
}

export async function createLoteDoEvento(eventoId: string, payload: LoteEventoPayload): Promise<LoteEvento> {
  const { data } = await apiClient.post<ApiLoteEvento>(lotesEventoUrl(eventoId), payload);
  return toLoteEvento(data);
}

export async function updateLoteDoEvento(eventoId: string, loteId: string, payload: Partial<LoteEventoPayload>): Promise<LoteEvento> {
  const { data } = await apiClient.patch<ApiLoteEvento>(`${lotesEventoUrl(eventoId)}/${loteId}`, payload);
  return toLoteEvento(data);
}

export async function encerrarLoteDoEvento(eventoId: string, loteId: string): Promise<LoteEvento> {
  const { data } = await apiClient.post<ApiLoteEvento>(`${lotesEventoUrl(eventoId)}/${loteId}/close`, {});
  return toLoteEvento(data);
}

export async function deleteLoteDoEvento(eventoId: string, loteId: string): Promise<void> {
  await apiClient.delete(`${lotesEventoUrl(eventoId)}/${loteId}`);
}

export async function setModoLotes(eventoId: string, modo: ModoLotes): Promise<void> {
  await apiClient.patch(`/events/${eventoId}`, { batchMode: modo });
}

export async function createCategoria(eventoId: string, payload: CategoriaPayload): Promise<LoteIngresso> {
  const { data } = await apiClient.post<ApiLote>(lotesUrl(eventoId), payload);
  return toLoteIngresso(data);
}

export async function updateCategoria(
  eventoId: string,
  categoriaId: string,
  payload: Omit<CategoriaPayload, "batchId">,
): Promise<LoteIngresso> {
  const { data } = await apiClient.patch<ApiLote>(`${lotesUrl(eventoId)}/${categoriaId}`, payload);
  return toLoteIngresso(data);
}
