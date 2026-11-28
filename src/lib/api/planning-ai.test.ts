import { AxiosError, AxiosHeaders } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { postMock } = vi.hoisted(() => ({ postMock: vi.fn() }));

vi.mock("./apiClient", () => ({ apiClient: { post: postMock } }));

import {
  getAnalisePlanejamento,
  getPlanningAiErrorMessage,
  getSugestoesDespesas,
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

  it("pede sugestões com as observações e converte os valores", async () => {
    postMock.mockResolvedValue({
      data: {
        suggestions: [
          {
            description: "Seguranças",
            group: "fixed",
            category: "Staff",
            quantity: "4",
            unitPrice: "220.00",
            notes: null,
            reason: "Controle de acesso.",
          },
        ],
      },
    });

    const sugestoes = await getSugestoesDespesas("e1", "  open bar  ");

    expect(postMock).toHaveBeenCalledWith(
      "/events/e1/planning/ai/expense-suggestions",
      { notes: "open bar" },
      { timeout: PLANNING_AI_TIMEOUT_MS },
    );
    expect(sugestoes[0]).toMatchObject({ quantity: 4, unitPrice: 220, notes: null });
  });

  it("não envia notes quando o campo está vazio", async () => {
    postMock.mockResolvedValue({ data: { suggestions: [] } });

    await getSugestoesDespesas("e1", "   ");

    expect(postMock).toHaveBeenCalledWith("/events/e1/planning/ai/expense-suggestions", {}, expect.anything());
  });

  it("traduz 503, 429 e tempo esgotado para mensagens em pt-BR", () => {
    expect(getPlanningAiErrorMessage(erroHttp(503), "sugestoes")).toBe(MENSAGEM_IA_INDISPONIVEL);
    expect(getPlanningAiErrorMessage(erroHttp(429), "sugestoes")).toBe(
      "Você fez muitas sugestões seguidas. Aguarde um pouco.",
    );
    expect(getPlanningAiErrorMessage(erroHttp(429), "analise")).toBe(
      "Você fez muitas análises seguidas. Aguarde um pouco.",
    );
    expect(getPlanningAiErrorMessage(erroHttp(400, "As observações devem ter no máximo 1000 caracteres."), "sugestoes")).toBe(
      "As observações devem ter no máximo 1000 caracteres.",
    );
    expect(getPlanningAiErrorMessage(new AxiosError("timeout", "ECONNABORTED"), "sugestoes")).toBe(
      "A IA demorou demais para responder. Tente de novo.",
    );
    expect(getPlanningAiErrorMessage(new Error("x"), "sugestoes")).toBe(MENSAGEM_IA_INDISPONIVEL);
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
