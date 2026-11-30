import { isAxiosError } from "axios";
import { apiClient } from "./apiClient";
import { parseApiError } from "./errors";
import type {
  AnalisePlanejamento,
  RodadaEntrevistaRequest,
  RodadaEntrevistaResponse,
  SugestaoDataIa,
  SugestaoDespesa,
  TemaEntrevista,
} from "@/types/planejamento";

export const PLANNING_AI_TIMEOUT_MS = 60_000;

interface ApiSugestaoDespesa extends Omit<SugestaoDespesa, "quantity" | "unitPrice"> {
  quantity: number | string;
  unitPrice: number | string | null;
}

interface ApiRodadaEntrevista extends Omit<RodadaEntrevistaResponse, "draft"> {
  draft: { items: ApiSugestaoDespesa[]; answered: TemaEntrevista[] };
}

function paraSugestao(item: ApiSugestaoDespesa): SugestaoDespesa {
  return {
    description: item.description,
    group: item.group,
    category: item.category,
    quantity: Number(item.quantity),
    unitPrice: item.unitPrice === null || item.unitPrice === undefined ? null : Number(item.unitPrice),
    notes: item.notes ?? null,
    topic: item.topic,
  };
}

export async function enviarRodadaEntrevista(
  eventoId: string,
  requisicao: RodadaEntrevistaRequest,
): Promise<RodadaEntrevistaResponse> {
  const { data } = await apiClient.post<ApiRodadaEntrevista>(
    `/events/${eventoId}/planning/ai/interview`,
    requisicao,
    { timeout: PLANNING_AI_TIMEOUT_MS },
  );
  return {
    draft: { items: data.draft.items.map(paraSugestao), answered: data.draft.answered },
    reply: data.reply ?? null,
    question: data.question ?? null,
    done: data.done,
  };
}

export async function getSugestoesDeDatas(eventoId: string): Promise<SugestaoDataIa[]> {
  const { data } = await apiClient.post<{ suggestions: (Omit<SugestaoDataIa, "amount"> & { amount: number | string | null })[] }>(
    `/events/${eventoId}/planning/ai/schedule`,
    {},
    { timeout: PLANNING_AI_TIMEOUT_MS },
  );
  return data.suggestions.map((sugestao) => ({
    ...sugestao,
    expenseId: sugestao.expenseId ?? null,
    amount: sugestao.amount === null || sugestao.amount === undefined ? null : Number(sugestao.amount),
  }));
}

export async function getAnalisePlanejamento(eventoId: string): Promise<AnalisePlanejamento> {
  const { data } = await apiClient.post<AnalisePlanejamento>(
    `/events/${eventoId}/planning/ai/review`,
    {},
    { timeout: PLANNING_AI_TIMEOUT_MS },
  );
  return {
    insights: data.insights.map((insight) => ({
      severity: insight.severity,
      title: insight.title,
      detail: insight.detail,
      action: insight.action ? { type: insight.action.type, expenseId: insight.action.expenseId ?? null } : null,
    })),
    generatedAt: data.generatedAt,
  };
}

export type AcaoPlanejamentoIa = "entrevista" | "analise" | "calendario";

const MENSAGEM_LIMITE: Record<AcaoPlanejamentoIa, string> = {
  entrevista: "Você enviou muitas respostas seguidas. Aguarde um pouco e tente de novo.",
  analise: "Você fez muitas análises seguidas. Aguarde um pouco.",
  calendario: "Você pediu muitas sugestões de datas seguidas. Aguarde um pouco.",
};

export const MENSAGEM_IA_INDISPONIVEL = "A IA está indisponível agora. Tente de novo em instantes.";

export function getPlanningAiErrorMessage(error: unknown, acao: AcaoPlanejamentoIa): string {
  if (!isAxiosError(error)) return MENSAGEM_IA_INDISPONIVEL;

  const { status, messages } = parseApiError(error);
  if (status === undefined) {
    return error.code === "ECONNABORTED" || error.code === "ETIMEDOUT"
      ? "A IA demorou demais para responder. Tente de novo."
      : "Não foi possível conectar à Hubee. Verifique sua conexão e tente novamente.";
  }

  switch (status) {
    case 400:
    case 422:
      return messages[0] ?? MENSAGEM_IA_INDISPONIVEL;
    case 429:
      return MENSAGEM_LIMITE[acao];
    case 401:
    case 403:
      return "Você não tem permissão para usar a IA neste planejamento.";
    default:
      return MENSAGEM_IA_INDISPONIVEL;
  }
}
