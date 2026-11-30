import { apiClient } from "./apiClient";
import { toLoteIngresso, type ApiLote } from "./ticket-types";
import type {
  DespesaPlanejamento,
  DespesaPlanejamentoPayload,
  EventoPlanejamento,
  GrupoDespesa,
  ParcelaDespesa,
  ParcelaPayload,
  LotePlanejamento,
  ModalidadeLotePlanejamento,
  StatusPagamentoDespesa,
} from "@/types/planejamento";
import type { LoteIngresso } from "@/types/lote-ingresso";
import type { StatusEvento } from "@/types/organizacao";

export interface ApiDespesa {
  id: string;
  group: GrupoDespesa;
  category: string;
  description: string;
  supplierId: string | null;
  supplierName: string | null;
  quantity: number | string;
  unitPrice: number | string;
  amount: number | string;
  responsible: string | null;
  quoted: boolean;
  paymentStatus: StatusPagamentoDespesa;
  notes: string | null;
  dueDate: string | null;
}

interface ApiEventoPlanejamento {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  salesStartDate?: string | null;
  status?: StatusEvento;
  venue?: { name: string } | null;
  ticketTypes?: ApiLote[];
}

interface ApiLoteResumo {
  id: string;
  batch: string;
  price: number | string;
  quantity: number;
  modality: ModalidadeLotePlanejamento;
  sequential: boolean;
}

interface ApiResumoPlanejamento {
  expectedAudience: number | null;
  expenses?: { total: number | string; itemCount: number };
  tickets: { lots: ApiLoteResumo[] };
}

export interface PlanejamentoEventoApi {
  evento: EventoPlanejamento;
  lotes: LotePlanejamento[];
  lotesVenda: LoteIngresso[];
}

export interface ResumoPlanejamento {
  publicoEsperado: number | null;
  despesaTotal: number;
  itensDespesa: number;
  lotes: LotePlanejamento[];
}

function toLotePlanejamento(lote: ApiLoteResumo): LotePlanejamento {
  return {
    id: lote.id,
    batch: lote.batch,
    price: Number(lote.price),
    quantity: lote.quantity,
    modality: lote.modality,
    sequential: lote.sequential,
  };
}

export function toDespesaPlanejamento(despesa: ApiDespesa): DespesaPlanejamento {
  return {
    id: despesa.id,
    group: despesa.group,
    category: despesa.category,
    description: despesa.description,
    supplierId: despesa.supplierId ?? null,
    supplierName: despesa.supplierName ?? null,
    quantity: Number(despesa.quantity),
    unitPrice: Number(despesa.unitPrice),
    amount: Number(despesa.amount),
    responsible: despesa.responsible ?? null,
    quoted: despesa.quoted,
    paymentStatus: despesa.paymentStatus,
    notes: despesa.notes ?? null,
    dueDate: despesa.dueDate ?? null,
  };
}

const despesasUrl = (eventoId: string) => `/events/${eventoId}/expenses`;

export async function getDespesas(eventoId: string): Promise<DespesaPlanejamento[]> {
  const { data } = await apiClient.get<ApiDespesa[]>(despesasUrl(eventoId));
  return data.map(toDespesaPlanejamento);
}

export async function createDespesa(
  eventoId: string,
  payload: DespesaPlanejamentoPayload,
): Promise<DespesaPlanejamento> {
  const { data } = await apiClient.post<ApiDespesa>(despesasUrl(eventoId), payload);
  return toDespesaPlanejamento(data);
}

export async function createDespesasEmLote(
  eventoId: string,
  items: DespesaPlanejamentoPayload[],
): Promise<DespesaPlanejamento[]> {
  const { data } = await apiClient.post<ApiDespesa[]>(`${despesasUrl(eventoId)}/batch`, { items });
  return data.map(toDespesaPlanejamento);
}

export async function updateDespesa(
  eventoId: string,
  despesaId: string,
  payload: Partial<DespesaPlanejamentoPayload>,
): Promise<DespesaPlanejamento> {
  const { data } = await apiClient.patch<ApiDespesa>(`${despesasUrl(eventoId)}/${despesaId}`, payload);
  return toDespesaPlanejamento(data);
}

export async function deleteDespesa(eventoId: string, despesaId: string): Promise<void> {
  await apiClient.delete(`${despesasUrl(eventoId)}/${despesaId}`);
}

export async function getPlanejamentoEvento(eventoId: string): Promise<PlanejamentoEventoApi> {
  const [{ data: evento }, { data: resumo }] = await Promise.all([
    apiClient.get<ApiEventoPlanejamento>(`/events/${eventoId}`),
    apiClient.get<ApiResumoPlanejamento>(`/events/${eventoId}/planning/summary`),
  ]);
  return {
    evento: {
      id: evento.id,
      name: evento.name,
      startDate: evento.startDate,
      endDate: evento.endDate,
      salesStartDate: evento.salesStartDate ?? null,
      venueName: evento.venue?.name ?? "Local a definir",
      expectedAudience: resumo.expectedAudience ?? null,
      status: evento.status ?? "draft",
    },
    lotes: (resumo.tickets?.lots ?? []).map(toLotePlanejamento),
    lotesVenda: (evento.ticketTypes ?? []).map(toLoteIngresso),
  };
}

export async function getResumoPlanejamento(eventoId: string): Promise<ResumoPlanejamento> {
  const { data } = await apiClient.get<ApiResumoPlanejamento>(`/events/${eventoId}/planning/summary`);
  return {
    publicoEsperado: data.expectedAudience ?? null,
    despesaTotal: Number(data.expenses?.total ?? 0),
    itensDespesa: data.expenses?.itemCount ?? 0,
    lotes: (data.tickets?.lots ?? []).map(toLotePlanejamento),
  };
}

export interface ApiParcela extends Omit<ParcelaDespesa, "amount"> {
  amount: number | string;
}

export function toParcelaDespesa(parcela: ApiParcela): ParcelaDespesa {
  return {
    id: parcela.id,
    expenseId: parcela.expenseId,
    expenseDescription: parcela.expenseDescription,
    expenseGroup: parcela.expenseGroup,
    expenseCategory: parcela.expenseCategory,
    supplierName: parcela.supplierName ?? null,
    dueDate: parcela.dueDate,
    amount: Number(parcela.amount),
    status: parcela.status,
    paidBy: parcela.paidBy ?? null,
    paymentMethod: parcela.paymentMethod ?? null,
  };
}

const parcelasUrl = (eventoId: string, despesaId: string) => `${despesasUrl(eventoId)}/${despesaId}/installments`;

export async function getParcelas(eventoId: string): Promise<ParcelaDespesa[]> {
  const { data } = await apiClient.get<ApiParcela[]>(`/events/${eventoId}/installments`);
  return data.map(toParcelaDespesa);
}

export async function createParcela(
  eventoId: string,
  despesaId: string,
  payload: ParcelaPayload,
): Promise<ParcelaDespesa> {
  const { data } = await apiClient.post<ApiParcela>(parcelasUrl(eventoId, despesaId), payload);
  return toParcelaDespesa(data);
}

export async function updateParcela(
  eventoId: string,
  despesaId: string,
  parcelaId: string,
  payload: Partial<ParcelaPayload>,
): Promise<ParcelaDespesa> {
  const { data } = await apiClient.patch<ApiParcela>(`${parcelasUrl(eventoId, despesaId)}/${parcelaId}`, payload);
  return toParcelaDespesa(data);
}

export async function deleteParcela(eventoId: string, despesaId: string, parcelaId: string): Promise<void> {
  await apiClient.delete(`${parcelasUrl(eventoId, despesaId)}/${parcelaId}`);
}

export async function updatePublicoEsperado(eventoId: string, expectedAudience: number | null): Promise<void> {
  await apiClient.patch(`/events/${eventoId}`, { expectedAudience });
}
