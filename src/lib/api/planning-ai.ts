import { isAxiosError } from "axios";
import { apiClient } from "./apiClient";
import { parseApiError } from "./errors";
import type { AnalisePlanejamento, SugestaoDespesa } from "@/types/planejamento";

export const PLANNING_AI_TIMEOUT_MS = 60_000;

interface ApiSugestaoDespesa extends Omit<SugestaoDespesa, "quantity" | "unitPrice"> {
  quantity: number | string;
  unitPrice: number | string;
}

export async function getSugestoesDespesas(eventoId: string, notes?: string): Promise<SugestaoDespesa[]> {
  const texto = notes?.trim();
  const { data } = await apiClient.post<{ suggestions: ApiSugestaoDespesa[] }>(
    `/events/${eventoId}/planning/ai/expense-suggestions`,
    texto ? { notes: texto } : {},
    { timeout: PLANNING_AI_TIMEOUT_MS },
  );
  return data.suggestions.map((sugestao) => ({
    description: sugestao.description,
    group: sugestao.group,
    category: sugestao.category,
    quantity: Number(sugestao.quantity),
    unitPrice: Number(sugestao.unitPrice),
    notes: sugestao.notes ?? null,
    reason: sugestao.reason,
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

export type AcaoPlanejamentoIa = "sugestoes" | "analise";

const MENSAGEM_LIMITE: Record<AcaoPlanejamentoIa, string> = {
  sugestoes: "Você fez muitas sugestões seguidas. Aguarde um pouco.",
  analise: "Você fez muitas análises seguidas. Aguarde um pouco.",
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
