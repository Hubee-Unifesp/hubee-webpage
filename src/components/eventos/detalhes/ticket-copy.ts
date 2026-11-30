import type { EventDetails, TicketModality } from "@/lib/api/events";
import { countEventDays, startHour } from "./format";

type IntroEvent = Pick<EventDetails, "category" | "startDate" | "endDate" | "ticketTypes">;

function periodOfDay(hour: number): string {
  if (hour >= 5 && hour < 12) return "nessa manhã";
  if (hour >= 12 && hour < 18) return "nessa tarde";
  return "nessa noite";
}

export function isFreeEvent(event: Pick<EventDetails, "ticketTypes">): boolean {
  return event.ticketTypes.length > 0 && event.ticketTypes.every((ticket) => ticket.price === 0);
}

export function ticketsIntro(event: IntroEvent): string {
  if (isFreeEvent(event)) {
    return "A entrada é gratuita. Garanta seu ingresso para reservar seu lugar.";
  }

  const days = countEventDays(event.startDate, event.endDate);
  const base =
    days > 1
      ? `Escolha seu ingresso para os ${days} dias de evento.`
      : `Escolha seu ingresso e garanta seu lugar ${periodOfDay(startHour(event.startDate))}.`;

  return event.category === "shows" ? `${base} O resto é com a música.` : base;
}

export function buyLabel(price: number): string {
  return price === 0 ? "Garantir ingresso" : "Comprar";
}

const MODALITY_NOTES: Record<TicketModality, { title: string; text: string } | null> = {
  inteira: null,
  meia: {
    title: "Meia-entrada",
    text: "Válida para quem tem direito por lei, como estudantes, pessoas idosas, pessoas com deficiência e jovens de baixa renda. Leve um documento que comprove o direito: ele pode ser pedido na entrada.",
  },
  estudante: {
    title: "Exclusivo para estudantes",
    text: "Leve a carteira de estudante válida ou um comprovante de matrícula: ele pode ser pedido na entrada.",
  },
  vip: {
    title: "VIP",
    text: "Os benefícios do VIP são definidos pela organização. Confira em “Sobre o evento” ou fale com quem organiza antes de comprar.",
  },
  cortesia: {
    title: "Cortesia",
    text: "Ingresso sem custo, limitado à quantidade disponível.",
  },
};

const MODALITY_TITLES: Record<TicketModality, string | null> = {
  inteira: null,
  meia: "Meia-entrada",
  estudante: "Exclusivo para estudantes",
  vip: "VIP",
  cortesia: "Cortesia",
};

export function modalityNote(
  modality: TicketModality,
  description: string | null = null,
): { title: string | null; text: string } | null {
  if (description) return { title: MODALITY_TITLES[modality], text: description };
  return MODALITY_NOTES[modality];
}
