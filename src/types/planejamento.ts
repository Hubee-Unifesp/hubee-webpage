export type GrupoDespesa = "fixed" | "variable" | "marketing";

export type StatusPagamentoDespesa = "pendente" | "pago" | "atrasado" | "cancelado";

export interface DespesaPlanejamento {
  id: string;
  group: GrupoDespesa;
  category: string;
  description: string;
  supplierId: string | null;
  supplierName: string | null;
  quantity: number;
  unitPrice: number;
  amount: number;
  responsible: string | null;
  quoted: boolean;
  paymentStatus: StatusPagamentoDespesa;
  notes: string | null;
  dueDate: string | null;
}

export interface DespesaPlanejamentoPayload {
  group: GrupoDespesa;
  category: string;
  description: string;
  supplierId: string | null;
  quantity: number;
  unitPrice: number;
  responsible: string | null;
  quoted: boolean;
  paymentStatus: StatusPagamentoDespesa;
  notes: string | null;
}

export type ModalidadeLotePlanejamento = "inteira" | "meia" | "estudante" | "vip" | "cortesia";

export interface LotePlanejamento {
  id: string;
  batch: string;
  price: number;
  quantity: number;
  modality: ModalidadeLotePlanejamento;
  sequential: boolean;
}

export interface EventoPlanejamento {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  venueName: string;
  expectedAudience: number | null;
}

export interface FornecedorPlanejamento {
  id: string;
  companyName: string;
  category: string | null;
}

export interface TotaisDespesas {
  total: number;
  porGrupo: Record<GrupoDespesa, number>;
  pago: number;
  pendente: number;
  cotados: number;
  itens: number;
}

export interface IndicadoresPublico {
  audience: number;
  revenue: number | null;
  averageTicket: number | null;
  breakEven: number | null;
  costPerPerson: number | null;
  profit: number | null;
  breakEvenBatch: string | null;
}

export interface ParcelaDespesa {
  id: string;
  expenseId: string;
  expenseDescription: string;
  expenseGroup: GrupoDespesa;
  expenseCategory: string;
  supplierName: string | null;
  dueDate: string;
  amount: number;
  status: StatusPagamentoDespesa;
  paidBy: string | null;
  paymentMethod: string | null;
}

export interface ParcelaPayload {
  dueDate: string;
  amount: number;
  status: StatusPagamentoDespesa;
  paidBy: string | null;
  paymentMethod: string | null;
}

export interface SugestaoDespesa {
  description: string;
  group: GrupoDespesa;
  category: string;
  quantity: number;
  unitPrice: number;
  notes: string | null;
  reason: string;
}

export type SeveridadeInsight = "critical" | "warning" | "info";

export type TipoAcaoInsight = "filter_not_quoted" | "filter_to_pay" | "edit_expense" | "edit_lots" | "edit_audience";

export interface AcaoInsight {
  type: TipoAcaoInsight;
  expenseId: string | null;
}

export interface InsightPlanejamento {
  severity: SeveridadeInsight;
  title: string;
  detail: string;
  action: AcaoInsight | null;
}

export interface AnalisePlanejamento {
  insights: InsightPlanejamento[];
  generatedAt: string;
}
