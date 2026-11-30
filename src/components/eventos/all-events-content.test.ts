import { describe, expect, it } from "vitest";
import type { EventSummary, HomeEvents } from "@/lib/api/events";
import {
  getBaseEventsForList,
  getHeaderInfoForList,
  isValidListSlug,
  toggleCategoryFilter,
} from "./all-events-content";

function makeSummary(id: string): EventSummary {
  return {
    id,
    title: `Evento ${id}`,
    category: "festas",
    organizerName: "Atlética Hubee",
    venueName: "Quadra Central · São José dos Campos",
    startDate: "2026-12-01T22:00:00.000Z",
    endDate: "2026-12-02T04:00:00.000Z",
    price: 30,
    capacity: 200,
    ticketsSold: 50,
  };
}

describe("all-events-content helpers (GOL-312)", () => {
  it("valida slugs de lista suportados em /eventos", () => {
    expect(isValidListSlug("essa-semana")).toBe(true);
    expect(isValidListSlug("esgotando")).toBe(true);
    expect(isValidListSlug("gratuitos")).toBe(true);
    expect(isValidListSlug("invalido")).toBe(false);
    expect(isValidListSlug(null)).toBe(false);
  });

  it("retorna metadados de Hero corretos para cada recorte de lista", () => {
    expect(getHeaderInfoForList(null)).toMatchObject({
      firstLine: "EXPLORAR",
      secondLine: "EVENTOS",
      title: "Explorar Eventos",
    });
    expect(getHeaderInfoForList("essa-semana")).toMatchObject({
      firstLine: "EVENTOS",
      secondLine: "DESTA SEMANA",
      title: "Eventos desta semana",
    });
    expect(getHeaderInfoForList("esgotando")).toMatchObject({
      firstLine: "INGRESSOS",
      secondLine: "ESGOTANDO",
      title: "Ingressos esgotando",
    });
    expect(getHeaderInfoForList("gratuitos")).toMatchObject({
      firstLine: "EVENTOS",
      secondLine: "GRATUITOS",
      title: "Eventos gratuitos",
    });
  });

  it("seleciona a lista base correspondente ao slug ativo", () => {
    const homeData: HomeEvents = {
      featured: [makeSummary("feat-1")],
      thisWeek: {
        startDate: "2026-12-01",
        endDate: "2026-12-07",
        events: [makeSummary("week-1")],
      },
      sellingOut: [makeSummary("sell-1")],
      free: [makeSummary("free-1")],
      upcoming: [makeSummary("up-1"), makeSummary("up-2")],
      categories: [],
      cities: [],
    };

    expect(getBaseEventsForList(homeData, null).map((e) => e.id)).toEqual(["up-1", "up-2"]);
    expect(getBaseEventsForList(homeData, "essa-semana").map((e) => e.id)).toEqual(["week-1"]);
    expect(getBaseEventsForList(homeData, "esgotando").map((e) => e.id)).toEqual(["sell-1"]);
    expect(getBaseEventsForList(homeData, "gratuitos").map((e) => e.id)).toEqual(["free-1"]);
  });

  it("alterna categorias nas pílulas rápidas da Hero", () => {
    expect(toggleCategoryFilter([], "festas")).toEqual(["festas"]);
    expect(toggleCategoryFilter(["festas"], "shows")).toEqual(["festas", "shows"]);
    expect(toggleCategoryFilter(["festas", "shows"], "festas")).toEqual(["shows"]);
  });
});
