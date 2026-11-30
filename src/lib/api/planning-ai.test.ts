import { AxiosError, AxiosHeaders } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { postMock } = vi.hoisted(() => ({ postMock: vi.fn() }));

vi.mock("./apiClient", () => ({ apiClient: { post: postMock } }));

import {
  getAnalisePlanejamento,
  getPlanningAiErrorMessage,
  enviarRodadaEntrevista,
  MENSAGEM_IA_INDISPONIVEL,
  PLANNING_AI_TIMEOUT_MS,
} from "./planning-ai";

function erroHttp(status: number, message?: string) {
  const headers = new AxiosHeaders();
  return new AxiosError("falha", "ERR_BAD_RESPONSE", undefined, undefined, {
    status,
    statusText: "",
    headers,
    config: { headers },
    data: message ? { message } : {},
  });
}

describe("planning ai api", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("envia a rodada da entrevista e converte os valores, mantendo null como a cotar", async () => {
    postMock.mockResolvedValue({
      data: {
        draft: {
          items: [
            { description: "Seguranças", group: "fixed", category: "Staff", quantity: "4", unitPrice: "200.00", notes: null, topic: "staff" },
            { description: "Limpeza", group: "fixed", category: "Staff", quantity: 1, unitPrice: null, notes: null, topic: "staff" },
          ],
          answered: ["venue"],
        },
        reply: "Anotado.",
        question: { topic: "structure", text: "Que estrutura?" },
        done: false,
      },
    });

    const rodada = await enviarRodadaEntrevista("e1", { topic: "venue", answer: "espaço cedido" });

    expect(postMock).toHaveBeenCalledWith(
      "/events/e1/planning/ai/interview",
      { topic: "venue", answer: "espaço cedido" },
      { timeout: PLANNING_AI_TIMEOUT_MS },
    );
    expect(rodada.draft.items.map((item) => [item.quantity, item.unitPrice])).toEqual([
      [4, 200],
      [1, null],
    ]);
    expect(rodada.question?.topic).toBe("structure");
  });

  it("traduz 503, 429 e tempo esgotado para mensagens em pt-BR", () => {
    expect(getPlanningAiErrorMessage(erroHttp(503), "entrevista")).toBe(MENSAGEM_IA_INDISPONIVEL);
    expect(getPlanningAiErrorMessage(erroHttp(429), "entrevista")).toBe(
      "Você enviou muitas respostas seguidas. Aguarde um pouco e tente de novo.",
    );
    expect(getPlanningAiErrorMessage(erroHttp(429), "analise")).toBe(
      "Você fez muitas análises seguidas. Aguarde um pouco.",
    );
    expect(getPlanningAiErrorMessage(erroHttp(400, "As observações devem ter no máximo 1000 caracteres."), "entrevista")).toBe(
      "As observações devem ter no máximo 1000 caracteres.",
    );
    expect(getPlanningAiErrorMessage(new AxiosError("timeout", "ECONNABORTED"), "entrevista")).toBe(
      "A IA demorou demais para responder. Tente de novo.",
    );
    expect(getPlanningAiErrorMessage(new Error("x"), "entrevista")).toBe(MENSAGEM_IA_INDISPONIVEL);
  });

  it("pede a análise do planejamento e normaliza a ação", async () => {
    postMock.mockResolvedValue({
      data: {
        insights: [
          { severity: "critical", title: "Break-even", detail: "Detalhe", action: { type: "edit_lots" } },
          { severity: "info", title: "Tudo certo", detail: "Detalhe", action: null },
        ],
        generatedAt: "2026-11-28T14:05:00.000Z",
      },
    });

    const analise = await getAnalisePlanejamento("e1");

    expect(postMock).toHaveBeenCalledWith("/events/e1/planning/ai/review", {}, { timeout: PLANNING_AI_TIMEOUT_MS });
    expect(analise.insights.map((insight) => insight.action)).toEqual([{ type: "edit_lots", expenseId: null }, null]);
    expect(analise.generatedAt).toBe("2026-11-28T14:05:00.000Z");
  });
});
