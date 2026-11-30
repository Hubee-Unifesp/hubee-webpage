import type { EventoEditavel, LocalEvento, LoteEvento } from "@/types/evento-editor";
import type { AgeRating, EventCategory } from "@/lib/api/events.types";
import type { PapelOrganizador, StatusEvento } from "@/types/organizacao";

export type EtapaEvento = "dados" | "planejamento" | "lotes" | "revisao";

export function isEtapaEvento(valor: unknown): valor is EtapaEvento {
  return valor === "dados" || valor === "planejamento" || valor === "lotes" || valor === "revisao";
}

export type FluxoCriacao = "planejamento" | "venda";

export function isFluxoCriacao(valor: unknown): valor is FluxoCriacao {
  return valor === "planejamento" || valor === "venda";
}

export function etapaAposCriar(fluxo: FluxoCriacao): EtapaEvento {
  return fluxo === "venda" ? "lotes" : "planejamento";
}

export const DESTINOS: Record<FluxoCriacao, { rotulo: string; dica: string }> = {
  planejamento: {
    rotulo: "Planejar orçamento",
    dica: "Planejar orçamento mostra quantos ingressos pagam o evento.",
  },
  venda: {
    rotulo: "Ir para os ingressos",
    dica: "Ir para os ingressos leva direto aos lotes e à publicação.",
  },
};

export const etapasEvento: readonly { id: EtapaEvento; label: string }[] = [
  { id: "dados", label: "Dados do evento" },
  { id: "planejamento", label: "Planejamento" },
  { id: "lotes", label: "Ingressos" },
  { id: "revisao", label: "Revisão" },
];

export const CAPA_MAX_BYTES = 2 * 1024 * 1024;
export const CAPA_ENTRADA_MAX_BYTES = 20 * 1024 * 1024;
export const CAPA_PROPORCAO = 16 / 9;
export const CAPA_LARGURA_MAXIMA = 1920;

export function canEditEvent(papel: PapelOrganizador, status?: StatusEvento): boolean {
  return (papel === "administrador" || papel === "membro") && status !== "cancelled";
}

export function validarCapa(arquivo: { type: string; size: number }): string | null {
  if (arquivo.type && !arquivo.type.startsWith("image/")) {
    return "Formato inválido. Escolha um arquivo de imagem.";
  }
  if (arquivo.size > CAPA_ENTRADA_MAX_BYTES) return "A imagem deve ter no máximo 20MB.";
  return null;
}

export interface FocoCapa {
  x: number;
  y: number;
}

export interface RecorteCapa {
  sx: number;
  sy: number;
  largura: number;
  altura: number;
}

export function limitarFoco(valor: number): number {
  return Math.min(1, Math.max(0, valor));
}

export function calcularRecorteCapa(largura: number, altura: number, foco: FocoCapa): RecorteCapa {
  const recorteLargura = Math.min(largura, altura * CAPA_PROPORCAO);
  const recorteAltura = recorteLargura / CAPA_PROPORCAO;
  return {
    sx: (largura - recorteLargura) * limitarFoco(foco.x),
    sy: (altura - recorteAltura) * limitarFoco(foco.y),
    largura: recorteLargura,
    altura: recorteAltura,
  };
}

export function calcularDimensoesSaidaCapa(recorteLargura: number): { largura: number; altura: number } {
  const largura = Math.max(1, Math.round(Math.min(recorteLargura, CAPA_LARGURA_MAXIMA)));
  return { largura, altura: Math.max(1, Math.round(largura / CAPA_PROPORCAO)) };
}

export interface ResumoCapacidade {
  total: number;
  capacidade: number;
  livres: number;
  excedente: number;
  percentual: number;
}

export function getResumoCapacidade(lotes: readonly LoteEvento[], capacidade: number): ResumoCapacidade {
  const total = lotes.reduce((soma, lote) => soma + lote.quantity, 0);
  return {
    total,
    capacidade,
    livres: Math.max(0, capacidade - total),
    excedente: Math.max(0, total - capacidade),
    percentual: capacidade > 0 ? Math.min(100, Math.round((total / capacidade) * 100)) : 0,
  };
}

export type EstadoPendencia = "ok" | "pendente" | "recomendado";

export interface PendenciaPublicacao {
  id: "dados" | "lotes" | "capacidade" | "capa";
  titulo: string;
  descricao: string;
  estado: EstadoPendencia;
}

export function getPendenciasPublicacao(evento: EventoEditavel, local: LocalEvento | null): PendenciaPublicacao[] {
  const quantidadeLotes = evento.lotes.length;
  const excedido = local !== null && getResumoCapacidade(evento.lotes, local.capacidade).excedente > 0;

  return [
    {
      id: "dados",
      titulo: "Dados do evento",
      descricao: "Nome, datas e local preenchidos.",
      estado: "ok",
    },
    {
      id: "lotes",
      titulo: "Ingressos",
      descricao:
        quantidadeLotes === 0
          ? "Crie pelo menos um lote para publicar."
          : `${quantidadeLotes} ${quantidadeLotes === 1 ? "lote criado" : "lotes criados"}.`,
      estado: quantidadeLotes === 0 ? "pendente" : "ok",
    },
    {
      id: "capacidade",
      titulo: "Capacidade",
      descricao: excedido
        ? "Os lotes passam da capacidade do local. Reduza a quantidade de ingressos para publicar."
        : "Os lotes cabem na capacidade do local.",
      estado: excedido ? "pendente" : "ok",
    },
    {
      id: "capa",
      titulo: "Capa",
      descricao: evento.photoUrl ? "Imagem enviada." : "Recomendada, mas não obrigatória.",
      estado: evento.photoUrl ? "ok" : "recomendado",
    },
  ];
}

export function podePublicar(pendencias: readonly PendenciaPublicacao[]): boolean {
  return pendencias.every((item) => item.estado !== "pendente");
}

export interface DadosPreviaCapa {
  name?: string;
  edition?: string | null;
  category?: EventCategory | "" | null;
  ageRating?: AgeRating | "" | null;
  startDate?: string | null;
  endDate?: string | null;
  venueName?: string | null;
  organizerName?: string | null;
  lotes?: readonly LoteVenda[];
}

export interface PreviaCapa {
  title: string;
  tagline: string | null;
  category: EventCategory;
  ageRating: AgeRating | null;
  startDate: string;
  endDate: string;
  venueName: string;
  organizerName: string;
  price: number | null;
}

function paraIso(valor: string | null | undefined): string | null {
  const data = valor ? new Date(valor) : null;
  return data && !Number.isNaN(data.getTime()) ? data.toISOString() : null;
}

type LoteVenda = Pick<LoteEvento, "price" | "modality" | "available" | "salesStartDate" | "salesEndDate">;

function tempoOuFim(valor: string | null): number {
  return valor ? new Date(valor).getTime() : Number.POSITIVE_INFINITY;
}

function compararTempo(a: string | null, b: string | null): number {
  const diferenca = tempoOuFim(a) - tempoOuFim(b);
  return Number.isNaN(diferenca) ? 0 : Math.sign(diferenca);
}

export function precoLoteAtual(lotes: readonly LoteVenda[], agora: Date = new Date()): number | null {
  const filas = new Map<string, { lote: LoteVenda; ordem: number }[]>();
  lotes.forEach((lote, ordem) => {
    filas.set(lote.modality, [...(filas.get(lote.modality) ?? []), { lote, ordem }]);
  });

  const precos: number[] = [];
  for (const fila of filas.values()) {
    const atual = [...fila]
      .sort(
        (a, b) =>
          compararTempo(a.lote.salesStartDate, b.lote.salesStartDate) ||
          compararTempo(a.lote.salesEndDate, b.lote.salesEndDate) ||
          a.lote.price - b.lote.price ||
          a.ordem - b.ordem,
      )
      .find(({ lote }) => lote.available > 0 && tempoOuFim(lote.salesEndDate) > agora.getTime());
    if (atual) precos.push(atual.lote.price);
  }
  const candidatos = precos.length > 0 ? precos : lotes.map((lote) => lote.price);
  return candidatos.length > 0 ? Math.min(...candidatos) : null;
}

export function montarPreviaCapa(dados: DadosPreviaCapa, agora: Date = new Date()): PreviaCapa {
  const startDate = paraIso(dados.startDate) ?? agora.toISOString();
  return {
    title: dados.name?.trim() || "Nome do evento",
    tagline: dados.edition?.trim() || null,
    category: dados.category || "outros",
    ageRating: dados.ageRating || null,
    startDate,
    endDate: paraIso(dados.endDate) ?? startDate,
    venueName: dados.venueName?.trim() || "Local do evento",
    organizerName: dados.organizerName?.trim() || "Sua organização",
    price: precoLoteAtual(dados.lotes ?? [], agora),
  };
}
