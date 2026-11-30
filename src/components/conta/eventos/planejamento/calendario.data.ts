import type { LoteIngresso } from "@/types/lote-ingresso";
import type {
  DespesaPlanejamento,
  EventoPlanejamento,
  ParcelaDespesa,
  SugestaoDataIa,
} from "@/types/planejamento";
import { estaAtrasada, valorDisponivel } from "./cronograma.data";
import { arredondar, formatarMoeda } from "./planejamento.data";

const DIA_MS = 24 * 60 * 60 * 1000;
const PRAZO_COTACAO_DIAS = 30;
const PRAZO_CONFIRMACAO_DIAS = 7;

export type TipoMarco = "evento" | "vendas" | "lote" | "parcela" | "regra" | "ia";

export type TomMarco = "evento" | "vendas" | "pago" | "pendente" | "atrasado" | "cancelado" | "sugestao";

export interface DespesaParaAgendar {
  id: string;
  descricao: string;
  restante: number;
}

export type AcaoMarco =
  | { tipo: "filtrar"; filtro: "sem-cotacao" | "a-pagar" }
  | { tipo: "agendar"; despesas: DespesaParaAgendar[] }
  | { tipo: "agendar-ia"; despesaId: string; valor: number | null };

export interface MarcoCalendario {
  id: string;
  tipo: TipoMarco;
  dia: string;
  titulo: string;
  detalhe?: string;
  valor?: number;
  tom: TomMarco;
  parcela?: ParcelaDespesa;
  acao?: AcaoMarco;
}

export interface DiaCalendario {
  chave: string;
  data: Date;
  doMes: boolean;
}

const ORDEM_TIPO: Record<TipoMarco, number> = { evento: 0, vendas: 1, lote: 2, parcela: 3, regra: 4, ia: 5 };

export function chaveDia(data: Date): string {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${data.getFullYear()}-${mes}-${dia}`;
}

export function chaveDeIso(iso: string): string {
  return chaveDia(new Date(iso));
}

function dataDeChave(chave: string): Date {
  const [ano, mes, dia] = chave.split("-").map(Number);
  return new Date(ano, mes - 1, dia);
}

function somarDias(chave: string, dias: number): string {
  const data = dataDeChave(chave);
  return chaveDia(new Date(data.getFullYear(), data.getMonth(), data.getDate() + dias));
}

function plural(quantidade: number, singular: string, varios: string): string {
  return quantidade === 1 ? `1 ${singular}` : `${quantidade} ${varios}`;
}

function listar(nomes: readonly string[], limite = 3): string {
  const visiveis = nomes.slice(0, limite).join(", ");
  return nomes.length > limite ? `${visiveis} e mais ${nomes.length - limite}` : visiveis;
}

export function semanasDoMes(ano: number, mes: number): DiaCalendario[][] {
  const primeiro = new Date(ano, mes, 1);
  const deslocamento = (primeiro.getDay() + 6) % 7;
  const inicio = new Date(ano, mes, 1 - deslocamento);
  const semanas: DiaCalendario[][] = [];
  for (let semana = 0; semana < 6; semana += 1) {
    const dias: DiaCalendario[] = [];
    for (let dia = 0; dia < 7; dia += 1) {
      const data = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + semana * 7 + dia);
      dias.push({ chave: chaveDia(data), data, doMes: data.getMonth() === mes });
    }
    if (semana > 0 && !dias.some((dia) => dia.doMes)) break;
    semanas.push(dias);
  }
  return semanas;
}

interface Entrada {
  evento: Pick<EventoPlanejamento, "name" | "startDate" | "endDate" | "salesStartDate">;
  lotes: readonly Pick<LoteIngresso, "id" | "batch" | "salesStartDate" | "salesEndDate">[];
  despesas: readonly DespesaPlanejamento[];
  parcelas: readonly ParcelaDespesa[];
  sugestoesIa?: readonly SugestaoDataIa[];
  hoje?: Date;
}

function marcosDoEvento({ evento }: Entrada): MarcoCalendario[] {
  const inicio = chaveDeIso(evento.startDate);
  const fim = chaveDeIso(evento.endDate);
  const marcos: MarcoCalendario[] = [];
  for (let dia = inicio, indice = 0; dia <= fim && indice < 31; dia = somarDias(dia, 1), indice += 1) {
    marcos.push({
      id: `evento-${dia}`,
      tipo: "evento",
      dia,
      titulo: indice === 0 ? `${evento.name} começa` : `${evento.name} · dia ${indice + 1}`,
      tom: "evento",
    });
  }
  if (evento.salesStartDate) {
    marcos.push({
      id: "vendas-inicio",
      tipo: "vendas",
      dia: chaveDeIso(evento.salesStartDate),
      titulo: "Início das vendas",
      detalhe: "Os ingressos ficam disponíveis para compra a partir deste dia.",
      tom: "vendas",
    });
  }
  return marcos;
}

function marcosDosLotes({ lotes }: Entrada): MarcoCalendario[] {
  return lotes.flatMap((lote) => {
    const marcos: MarcoCalendario[] = [];
    if (lote.salesStartDate) {
      marcos.push({ id: `lote-abre-${lote.id}`, tipo: "lote", dia: chaveDeIso(lote.salesStartDate), titulo: `${lote.batch} abre`, tom: "vendas" });
    }
    if (lote.salesEndDate) {
      marcos.push({ id: `lote-fecha-${lote.id}`, tipo: "lote", dia: chaveDeIso(lote.salesEndDate), titulo: `${lote.batch} encerra`, tom: "vendas" });
    }
    return marcos;
  });
}

function marcosDasParcelas({ parcelas, hoje = new Date() }: Entrada): MarcoCalendario[] {
  return parcelas.map((parcela) => ({
    id: `parcela-${parcela.id}`,
    tipo: "parcela",
    dia: chaveDeIso(parcela.dueDate),
    titulo: parcela.expenseDescription,
    detalhe: [parcela.expenseCategory, parcela.supplierName].filter(Boolean).join(" · "),
    valor: parcela.amount,
    tom:
      parcela.status === "pago"
        ? "pago"
        : parcela.status === "cancelado"
          ? "cancelado"
          : estaAtrasada(parcela, hoje)
            ? "atrasado"
            : "pendente",
    parcela,
  }));
}

export function sugestoesPorRegra({ evento, despesas, parcelas, hoje = new Date() }: Entrada): MarcoCalendario[] {
  const diaHoje = chaveDia(hoje);
  const diaEvento = chaveDeIso(evento.startDate);
  if (diaEvento < diaHoje) return [];

  const ativas = despesas.filter((despesa) => despesa.paymentStatus !== "cancelado" && despesa.quantity > 0);
  const sugestoes: MarcoCalendario[] = [];

  const semCotacao = ativas.filter((despesa) => !despesa.quoted);
  if (semCotacao.length > 0) {
    const prazo = somarDias(diaEvento, -PRAZO_COTACAO_DIAS);
    const atrasada = prazo < diaHoje;
    sugestoes.push({
      id: "regra-cotacao",
      tipo: "regra",
      dia: atrasada ? diaHoje : prazo,
      titulo: `Fechar ${plural(semCotacao.length, "cotação", "cotações")}`,
      detalhe: `${listar(semCotacao.map((despesa) => despesa.description))} ainda sem cotação. ${
        atrasada
          ? `O ideal era ter cotado até ${PRAZO_COTACAO_DIAS} dias antes do evento.`
          : `Cotar ${PRAZO_COTACAO_DIAS} dias antes do evento dá tempo de comparar fornecedores.`
      }`,
      tom: "sugestao",
      acao: { tipo: "filtrar", filtro: "sem-cotacao" },
    });
  }

  const paraAgendar = ativas
    .filter((despesa) => despesa.paymentStatus !== "pago" && despesa.amount > 0)
    .map((despesa) => ({ id: despesa.id, descricao: despesa.description, restante: valorDisponivel(despesa, parcelas) }))
    .filter((despesa) => despesa.restante > 0);
  if (paraAgendar.length > 0) {
    const total = arredondar(paraAgendar.reduce((soma, despesa) => soma + despesa.restante, 0));
    sugestoes.push({
      id: "regra-agendar",
      tipo: "regra",
      dia: diaHoje,
      titulo: `Agendar pagamento de ${plural(paraAgendar.length, "despesa", "despesas")}`,
      detalhe: `${formatarMoeda(total)} ainda sem data de pagamento: ${listar(paraAgendar.map((despesa) => despesa.descricao))}.`,
      valor: total,
      tom: "sugestao",
      acao: { tipo: "agendar", despesas: paraAgendar },
    });
  }

  const atrasadas = parcelas.filter((parcela) => estaAtrasada(parcela, hoje));
  if (atrasadas.length > 0) {
    sugestoes.push({
      id: "regra-atrasadas",
      tipo: "regra",
      dia: diaHoje,
      titulo: `${plural(atrasadas.length, "parcela atrasada", "parcelas atrasadas")}`,
      detalhe: `${listar(atrasadas.map((parcela) => parcela.expenseDescription))}. Pague ou mude a data de vencimento.`,
      valor: arredondar(atrasadas.reduce((soma, parcela) => soma + parcela.amount, 0)),
      tom: "atrasado",
      acao: { tipo: "filtrar", filtro: "a-pagar" },
    });
  }

  const confirmacao = somarDias(diaEvento, -PRAZO_CONFIRMACAO_DIAS);
  if (ativas.length > 0 && confirmacao >= diaHoje) {
    sugestoes.push({
      id: "regra-confirmar",
      tipo: "regra",
      dia: confirmacao,
      titulo: "Confirmar fornecedores e equipe",
      detalhe: "Uma semana antes, confirme com cada fornecedor do orçamento o horário de montagem, a chegada e o contato do dia.",
      tom: "sugestao",
    });
  }

  return sugestoes;
}

function marcosDaIa({ sugestoesIa = [] }: Entrada): MarcoCalendario[] {
  return sugestoesIa.map((sugestao, indice) => ({
    id: `ia-${indice}-${sugestao.date}`,
    tipo: "ia",
    dia: sugestao.date,
    titulo: sugestao.title,
    detalhe: sugestao.detail,
    valor: sugestao.amount ?? undefined,
    tom: "sugestao",
    acao:
      sugestao.kind === "pay" && sugestao.expenseId
        ? { tipo: "agendar-ia", despesaId: sugestao.expenseId, valor: sugestao.amount }
        : sugestao.kind === "quote"
          ? { tipo: "filtrar", filtro: "sem-cotacao" }
          : undefined,
  }));
}

export function montarMarcos(entrada: Entrada): MarcoCalendario[] {
  return [
    ...marcosDoEvento(entrada),
    ...marcosDosLotes(entrada),
    ...marcosDasParcelas(entrada),
    ...sugestoesPorRegra(entrada),
    ...marcosDaIa(entrada),
  ].sort((a, b) => a.dia.localeCompare(b.dia) || ORDEM_TIPO[a.tipo] - ORDEM_TIPO[b.tipo]);
}

export function agruparPorDia(marcos: readonly MarcoCalendario[]): Map<string, MarcoCalendario[]> {
  const porDia = new Map<string, MarcoCalendario[]>();
  for (const marco of marcos) {
    const lista = porDia.get(marco.dia) ?? [];
    lista.push(marco);
    porDia.set(marco.dia, lista);
  }
  return porDia;
}

export function proximosMarcos(marcos: readonly MarcoCalendario[], hoje: Date = new Date(), limite = 8): MarcoCalendario[] {
  const diaHoje = chaveDia(hoje);
  return marcos.filter((marco) => marco.dia >= diaHoje && marco.tom !== "pago" && marco.tom !== "cancelado").slice(0, limite);
}

export function diasAteEvento(evento: Pick<EventoPlanejamento, "startDate">, hoje: Date = new Date()): number {
  return Math.round((dataDeChave(chaveDeIso(evento.startDate)).getTime() - dataDeChave(chaveDia(hoje)).getTime()) / DIA_MS);
}

export function rotuloDia(chave: string): string {
  const texto = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(dataDeChave(chave));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function rotuloMes(ano: number, mes: number): string {
  const texto = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(ano, mes, 1));
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function paraDataHora(chave: string): string {
  const [ano, mes, dia] = chave.split("-").map(Number);
  return new Date(ano, mes - 1, dia, 12).toISOString();
}
