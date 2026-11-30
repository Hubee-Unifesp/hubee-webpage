import { describe, expect, it } from "vitest";
import type { RodadaEntrevistaResponse, SugestaoDespesa } from "@/types/planejamento";
import {
  aplicarRodadaEntrevista,
  conversaEntrevistaInicial,
  MENSAGEM_FINAL_ENTREVISTA,
  MENSAGEM_INICIAL_ENTREVISTA,
  mensagemInicialEntrevista,
  montarRequisicaoEntrevista,
  registrarEnvioEntrevista,
} from "./entrevista-orcamento";

const item = (overrides: Partial<SugestaoDespesa> = {}): SugestaoDespesa => ({
  description: "Seguranças",
  group: "fixed",
  category: "Staff",
  quantity: 4,
  unitPrice: 200,
  notes: null,
  topic: "staff",
  ...overrides,
});

function rodada(overrides: Partial<RodadaEntrevistaResponse> = {}): RodadaEntrevistaResponse {
  return {
    draft: { items: [item()], answered: [] },
    reply: "Anotado: 4 seguranças a R$ 200 cada.",
    question: { topic: "venue", text: "O espaço é alugado?" },
    done: false,
    ...overrides,
  };
}

describe("entrevista do orçamento", () => {
  it("começa explicando que só anota o que for dito", () => {
    const conversa = conversaEntrevistaInicial();

    expect(conversa.mensagens).toEqual([{ id: "1", autor: "assistente", texto: MENSAGEM_INICIAL_ENTREVISTA }]);
    expect(MENSAGEM_INICIAL_ENTREVISTA).toContain("Só anoto o que você disser");
  });

  it("abre listando o que já está no orçamento e sem contar despesas canceladas", () => {
    const texto = mensagemInicialEntrevista([
      { description: "Locação do ginásio", paymentStatus: "pendente" },
      { description: "Som e luz", paymentStatus: "pago" },
      { description: "Gerador", paymentStatus: "cancelado" },
    ]);

    expect(texto).toContain("Seu orçamento já tem 2 despesas: Locação do ginásio, Som e luz. Não vou anotar essas de novo.");
    expect(texto).not.toContain("Gerador");
    expect(mensagemInicialEntrevista([])).toBe(MENSAGEM_INICIAL_ENTREVISTA);
  });

  it("manda só a resposta na abertura e o rascunho com o tema nas rodadas seguintes", () => {
    const inicial = conversaEntrevistaInicial();
    expect(montarRequisicaoEntrevista(inicial, { tipo: "resposta", texto: "  4 seguranças a 200  " })).toEqual({
      answer: "4 seguranças a 200",
    });

    const depois = aplicarRodadaEntrevista(inicial, rodada());
    expect(montarRequisicaoEntrevista(depois, { tipo: "pular" })).toEqual({
      draft: { items: [item()], answered: [] },
      topic: "venue",
      skip: true,
    });
  });

  it("envia o valor editado como null quando o campo ficou vazio", () => {
    const conversa = aplicarRodadaEntrevista(conversaEntrevistaInicial(), rodada());
    const editada = { ...conversa, itens: conversa.itens.map((atual) => ({ ...atual, unitPrice: null })) };

    expect(montarRequisicaoEntrevista(editada, { tipo: "resposta", texto: "ok" }).draft?.items[0].unitPrice).toBeNull();
  });

  it("mostra a confirmação e a próxima pergunta, e a mensagem final quando termina", () => {
    const comEnvio = registrarEnvioEntrevista(conversaEntrevistaInicial(), { tipo: "resposta", texto: "4 seguranças" });
    const meio = aplicarRodadaEntrevista(comEnvio, rodada());

    expect(meio.mensagens.slice(-2).map((mensagem) => mensagem.texto)).toEqual([
      "Anotado: 4 seguranças a R$ 200 cada.",
      "O espaço é alugado?",
    ]);

    const fim = aplicarRodadaEntrevista(meio, rodada({ reply: null, question: null, done: true }));
    expect(fim.done).toBe(true);
    expect(fim.mensagens.at(-1)?.texto).toBe(MENSAGEM_FINAL_ENTREVISTA);

    const correcao = aplicarRodadaEntrevista(fim, rodada({ reply: "Anotado.", question: null, done: true }));
    expect(correcao.mensagens.at(-1)?.texto).toBe("Anotado.");
  });
});
