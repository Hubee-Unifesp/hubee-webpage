import type { EnvioAssistente, MensagemAssistente } from "@/lib/assistente-evento";
import type {
  DespesaPlanejamento,
  PerguntaEntrevista,
  RodadaEntrevistaRequest,
  RodadaEntrevistaResponse,
  TemaEntrevista,
} from "@/types/planejamento";
import { criarItensSugestao, paraItemEntrevista, type ItemSugestao } from "./sugestoes.data";

export const MENSAGEM_INICIAL_ENTREVISTA =
  "Vou montar o orçamento com você, tema por tema: local, estrutura, atrações, equipe, bar, divulgação, taxas e outros gastos. Só anoto o que você disser, e o que ficar sem valor entra como “a cotar”. Para começar, conte como vai ser o evento e o que você já sabe que vai gastar.";

export const MENSAGEM_FINAL_ENTREVISTA =
  "Passamos por todos os temas. Revise a lista, ajuste o que precisar e adicione ao orçamento. Se lembrar de mais algum gasto, é só escrever.";

export interface ConversaEntrevista {
  itens: ItemSugestao[];
  respondidos: TemaEntrevista[];
  pergunta: PerguntaEntrevista | null;
  iniciada: boolean;
  done: boolean;
  mensagens: MensagemAssistente[];
}

export function mensagemInicialEntrevista(despesas: readonly Pick<DespesaPlanejamento, "description" | "paymentStatus">[] = []): string {
  const cadastradas = despesas.filter((despesa) => despesa.paymentStatus !== "cancelado").map((despesa) => despesa.description);
  if (cadastradas.length === 0) return MENSAGEM_INICIAL_ENTREVISTA;
  const visiveis = cadastradas.slice(0, 6).join(", ");
  const lista = cadastradas.length > 6 ? `${visiveis} e mais ${cadastradas.length - 6}` : visiveis;
  const quantidade = cadastradas.length === 1 ? "1 despesa" : `${cadastradas.length} despesas`;
  return `Seu orçamento já tem ${quantidade}: ${lista}. Não vou anotar essas de novo. Vou passar tema por tema: local, estrutura, atrações, equipe, bar, divulgação, taxas e outros gastos, e em cada um eu lembro o que já está cadastrado. Só anoto o que você disser, e o que ficar sem valor entra como “a cotar”. Para começar, conte o que mais você vai gastar e que ainda não está no orçamento.`;
}

export function conversaEntrevistaInicial(
  despesas: readonly Pick<DespesaPlanejamento, "description" | "paymentStatus">[] = [],
): ConversaEntrevista {
  return {
    itens: [],
    respondidos: [],
    pergunta: null,
    iniciada: false,
    done: false,
    mensagens: [{ id: "1", autor: "assistente", texto: mensagemInicialEntrevista(despesas) }],
  };
}

function mensagem(conversa: ConversaEntrevista, autor: MensagemAssistente["autor"], texto: string, deslocamento = 0) {
  return { id: String(conversa.mensagens.length + 1 + deslocamento), autor, texto };
}

export function registrarEnvioEntrevista(conversa: ConversaEntrevista, envio: EnvioAssistente): ConversaEntrevista {
  const texto = envio.tipo === "pular" ? "Pular este tema" : envio.texto.trim();
  return { ...conversa, mensagens: [...conversa.mensagens, mensagem(conversa, "organizador", texto)] };
}

export function montarRequisicaoEntrevista(
  conversa: ConversaEntrevista,
  envio: EnvioAssistente,
): RodadaEntrevistaRequest {
  const requisicao: RodadaEntrevistaRequest = {};
  if (conversa.iniciada) {
    requisicao.draft = { items: conversa.itens.map(paraItemEntrevista), answered: conversa.respondidos };
  }
  if (conversa.pergunta) requisicao.topic = conversa.pergunta.topic;
  if (envio.tipo === "pular") requisicao.skip = true;
  else requisicao.answer = envio.texto.trim();
  return requisicao;
}

export function aplicarRodadaEntrevista(
  conversa: ConversaEntrevista,
  resposta: RodadaEntrevistaResponse,
): ConversaEntrevista {
  const novas: MensagemAssistente[] = [];
  if (resposta.reply) novas.push(mensagem(conversa, "assistente", resposta.reply));
  const proxima = resposta.question?.text ?? (conversa.done ? null : MENSAGEM_FINAL_ENTREVISTA);
  if (proxima) novas.push(mensagem(conversa, "assistente", proxima, novas.length));

  return {
    itens: criarItensSugestao(resposta.draft.items, conversa.itens),
    respondidos: resposta.draft.answered,
    pergunta: resposta.question,
    iniciada: true,
    done: resposta.done,
    mensagens: [...conversa.mensagens, ...novas],
  };
}
