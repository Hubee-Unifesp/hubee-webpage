import { describe, expect, it } from "vitest";
import type { EventTicketType } from "@/lib/api/events";
import { countEventDays, formatEventDateRange } from "./format";
import { buyLabel, isFreeEvent, modalityNote, ticketsIntro, upcomingNote, visibleTicketTypes } from "./ticket-copy";

function ticket(price: number): EventTicketType {
  return {
    id: `t-${price}`,
    batch: "1º Lote",
    price,
    modality: "inteira",
    description: null,
    soldOut: false,
    saleStatus: "on-sale",
    salesStartDate: null,
    available: 10,
    batchName: null,
    batchState: null,
  };
}

describe("formatEventDateRange", () => {
  it("mostra início e fim de um evento de vários dias", () => {
    expect(formatEventDateRange("2026-12-12T21:00:00.000Z", "2026-12-14T02:59:00.000Z")).toBe(
      "12 dez 2026 • Sábado • 18h até 13 dez 2026 • Domingo • 23h59",
    );
  });

  it("mostra só o horário de término quando o evento acaba no mesmo dia ou na madrugada", () => {
    expect(formatEventDateRange("2027-01-27T17:00:00.000Z", "2027-01-28T01:00:00.000Z")).toBe(
      "27 jan 2027 • Quarta-feira • 14h às 22h",
    );
    expect(formatEventDateRange("2026-12-05T01:00:00.000Z", "2026-12-05T07:00:00.000Z")).toBe(
      "4 dez 2026 • Sexta-feira • 22h às 4h",
    );
  });
});

describe("countEventDays", () => {
  it("conta os dias de calendário de um evento longo", () => {
    expect(countEventDays("2026-12-12T21:00:00.000Z", "2026-12-14T02:59:00.000Z")).toBe(2);
    expect(countEventDays("2027-03-18T12:00:00.000Z", "2027-03-19T21:00:00.000Z")).toBe(2);
  });

  it("trata uma virada de madrugada como um dia só", () => {
    expect(countEventDays("2026-12-05T01:00:00.000Z", "2026-12-05T07:00:00.000Z")).toBe(1);
  });
});

describe("ticketsIntro", () => {
  it("fala de entrada gratuita quando todos os lotes custam zero", () => {
    const event = {
      category: "festas" as const,
      startDate: "2027-01-27T17:00:00.000Z",
      endDate: "2027-01-28T01:00:00.000Z",
      ticketTypes: [ticket(0)],
    };
    expect(isFreeEvent(event)).toBe(true);
    expect(ticketsIntro(event)).toBe("A entrada é gratuita. Garanta seu ingresso para reservar seu lugar.");
  });

  it("usa o período do dia do início e só cita música em shows", () => {
    expect(
      ticketsIntro({
        category: "festas",
        startDate: "2027-01-27T17:00:00.000Z",
        endDate: "2027-01-28T01:00:00.000Z",
        ticketTypes: [ticket(30)],
      }),
    ).toBe("Escolha seu ingresso e garanta seu lugar nessa tarde.");

    expect(
      ticketsIntro({
        category: "shows",
        startDate: "2026-11-21T23:00:00.000Z",
        endDate: "2026-11-22T03:00:00.000Z",
        ticketTypes: [ticket(60)],
      }),
    ).toBe("Escolha seu ingresso e garanta seu lugar nessa noite. O resto é com a música.");
  });

  it("fala dos dias de evento quando ele dura mais de um dia", () => {
    expect(
      ticketsIntro({
        category: "shows",
        startDate: "2026-12-12T21:00:00.000Z",
        endDate: "2026-12-14T02:59:00.000Z",
        ticketTypes: [ticket(90)],
      }),
    ).toBe("Escolha seu ingresso para os 2 dias de evento. O resto é com a música.");
  });
});

describe("buyLabel e modalityNote", () => {
  it("troca Comprar por Garantir ingresso em lote gratuito", () => {
    expect(buyLabel(0)).toBe("Garantir ingresso");
    expect(buyLabel(50)).toBe("Comprar");
  });

  it("explica meia e VIP, sem nota para inteira", () => {
    expect(modalityNote("meia")?.title).toBe("Meia-entrada");
    expect(modalityNote("vip")?.text).toContain("benefícios");
    expect(modalityNote("inteira")).toBeNull();
  });

  it("usa a descrição escrita pela organização quando ela existe", () => {
    expect(modalityNote("vip", "Área em frente ao palco.")).toEqual({
      title: "VIP",
      text: "Área em frente ao palco.",
    });
    expect(modalityNote("inteira", "Acesso à pista.")).toEqual({ title: null, text: "Acesso à pista." });
  });
});

describe("upcomingNote", () => {
  const now = new Date("2026-11-30T12:00:00.000Z");

  it("explica a espera pela data de abertura ou pelo lote anterior", () => {
    expect(upcomingNote({ saleStatus: "upcoming", salesStartDate: "2026-12-10T12:00:00.000Z" }, now)).toMatch(
      /^Vendas abrem em 10 dez 2026/,
    );
    expect(upcomingNote({ saleStatus: "upcoming", salesStartDate: null }, now)).toBe(
      "Abre quando o lote anterior esgotar ou encerrar.",
    );
    expect(upcomingNote({ saleStatus: "on-sale", salesStartDate: null }, now)).toBeNull();
  });
});

describe("visibleTicketTypes", () => {
  const lote = (
    id: string,
    saleStatus: EventTicketType["saleStatus"],
    extra: Partial<EventTicketType> = {},
  ): EventTicketType => ({ ...ticket(50), id, batch: id, saleStatus, ...extra });

  it("mostra só o próximo lote em breve de cada modalidade", () => {
    const lotes = [
      lote("promocional", "on-sale"),
      lote("1º lote", "upcoming", { price: 60 }),
      lote("2º lote", "upcoming", { price: 70 }),
      lote("meia 1", "upcoming", { modality: "meia", price: 30 }),
      lote("meia 2", "upcoming", { modality: "meia", price: 35 }),
    ];
    expect(visibleTicketTypes(lotes).map((item) => item.id)).toEqual(["promocional", "1º lote", "meia 1"]);
  });

  it("segue a data de abertura antes do preço e mantém esgotados e encerrados", () => {
    const lotes = [
      lote("esgotado", "sold-out"),
      lote("encerrado", "closed"),
      lote("depois", "upcoming", { price: 40, salesStartDate: "2026-12-20T12:00:00.000Z" }),
      lote("antes", "upcoming", { price: 90, salesStartDate: "2026-12-10T12:00:00.000Z" }),
    ];
    expect(visibleTicketTypes(lotes).map((item) => item.id)).toEqual(["esgotado", "encerrado", "antes"]);
  });
});
