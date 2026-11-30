import { toDateTimeLocal } from "@/lib/validations/event.schema";
import type { LoteIngresso } from "@/types/lote-ingresso";

const HORA_MS = 60 * 60 * 1000;
const DIA_MS = 24 * HORA_MS;

export interface ContextoDatasLote {
  inicioEvento: string | null;
  fimEvento: string | null;
  inicioVendasEvento: string | null;
  lotes: readonly Pick<LoteIngresso, "id" | "salesEndDate">[];
}

export interface AtalhoData {
  rotulo: string;
  valor: string;
}

function paraTempo(valor: string | null | undefined): number | null {
  if (!valor) return null;
  const tempo = new Date(valor).getTime();
  return Number.isNaN(tempo) ? null : tempo;
}

function somarMeses(valor: string, meses: number): string {
  const data = new Date(valor);
  const dia = data.getDate();
  data.setMonth(data.getMonth() + meses);
  if (data.getDate() !== dia) data.setDate(0);
  return toDateTimeLocal(data.toISOString());
}

function somarMs(valor: string, ms: number): string {
  return toDateTimeLocal(new Date(new Date(valor).getTime() + ms).toISOString());
}

function semRepetidos(atalhos: AtalhoData[]): AtalhoData[] {
  const vistos = new Set<string>();
  return atalhos.filter(({ valor }) => (vistos.has(valor) ? false : (vistos.add(valor), true)));
}

export function limiteFimVendas(contexto: ContextoDatasLote | undefined): string {
  return toDateTimeLocal(contexto?.fimEvento ?? null);
}

/** Fim de vendas mais tarde entre os outros lotes: o próximo lote costuma abrir quando o anterior fecha. */
export function fimDoLoteAnterior(contexto: ContextoDatasLote, loteId: string | null): string | null {
  const fins = contexto.lotes
    .filter((lote) => lote.id !== loteId)
    .map((lote) => paraTempo(lote.salesEndDate))
    .filter((tempo): tempo is number => tempo !== null);
  return fins.length > 0 ? new Date(Math.max(...fins)).toISOString() : null;
}

export function atalhosInicioVendas(
  contexto: ContextoDatasLote | undefined,
  loteId: string | null,
  agora: Date = new Date(),
): AtalhoData[] {
  const limite = paraTempo(contexto?.fimEvento);
  const candidatos: AtalhoData[] = [];
  if (contexto?.inicioVendasEvento) {
    candidatos.push({ rotulo: "Início das vendas do evento", valor: toDateTimeLocal(contexto.inicioVendasEvento) });
  }
  const anterior = contexto ? fimDoLoteAnterior(contexto, loteId) : null;
  if (anterior) candidatos.push({ rotulo: "Quando o lote anterior fechar", valor: toDateTimeLocal(anterior) });
  candidatos.push({ rotulo: "Agora", valor: toDateTimeLocal(agora.toISOString()) });

  return semRepetidos(candidatos.filter(({ valor }) => limite === null || (paraTempo(valor) ?? 0) < limite));
}

export function atalhosFimVendas(
  inicio: string,
  contexto: ContextoDatasLote | undefined,
  agora: Date = new Date(),
): AtalhoData[] {
  const temInicio = paraTempo(inicio) !== null;
  const base = temInicio ? inicio : toDateTimeLocal(agora.toISOString());
  const baseTempo = paraTempo(base) ?? agora.getTime();
  const limite = paraTempo(contexto?.fimEvento);
  const candidatos: AtalhoData[] = [
    { rotulo: temInicio ? "1 semana depois" : "Em 1 semana", valor: somarMs(base, 7 * DIA_MS) },
    { rotulo: temInicio ? "1 mês depois" : "Em 1 mês", valor: somarMeses(base, 1) },
  ];
  if (contexto?.inicioEvento) {
    candidatos.push({ rotulo: "Até o início do evento", valor: toDateTimeLocal(contexto.inicioEvento) });
  }

  return semRepetidos(
    candidatos.filter(({ valor }) => {
      const tempo = paraTempo(valor);
      return tempo !== null && tempo > baseTempo && (limite === null || tempo <= limite);
    }),
  );
}

/**
 * Mantém o fim depois do início quando o início muda: preserva a duração que o lote tinha
 * (ou 1 mês, se não havia uma válida), sem passar do fim do evento.
 */
export function ajustarFimAoInicio(
  inicioNovo: string,
  inicioAnterior: string,
  fim: string,
  contexto: ContextoDatasLote | undefined,
): string {
  const novo = paraTempo(inicioNovo);
  const fimTempo = paraTempo(fim);
  if (novo === null || fimTempo === null || fimTempo > novo) return fim;

  const anterior = paraTempo(inicioAnterior);
  const proposto =
    anterior !== null && fimTempo > anterior ? somarMs(inicioNovo, fimTempo - anterior) : somarMeses(inicioNovo, 1);
  const limite = paraTempo(contexto?.fimEvento);
  if (limite === null || (paraTempo(proposto) ?? 0) <= limite) return proposto;
  return limite > novo ? toDateTimeLocal(new Date(limite).toISOString()) : "";
}

export function descreverDuracao(inicio: string, fim: string): string | null {
  const a = paraTempo(inicio);
  const b = paraTempo(fim);
  if (a === null || b === null || b <= a) return null;
  const dias = Math.round((b - a) / DIA_MS);
  if (dias >= 1) return `Lote à venda por ${dias} ${dias === 1 ? "dia" : "dias"}.`;
  const horas = Math.max(1, Math.round((b - a) / HORA_MS));
  return `Lote à venda por ${horas} ${horas === 1 ? "hora" : "horas"}.`;
}

export function contextoDatasLote(
  evento: { startDate: string; endDate: string; salesStartDate: string | null },
  lotes: ContextoDatasLote["lotes"],
): ContextoDatasLote {
  return {
    inicioEvento: evento.startDate,
    fimEvento: evento.endDate,
    inicioVendasEvento: evento.salesStartDate,
    lotes,
  };
}
