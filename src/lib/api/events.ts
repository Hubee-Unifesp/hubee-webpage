import { apiClient } from "./apiClient";
import { parseApiError } from "./errors";
import {
  calculateSoldPercentage,
  toOrganizacoesVinculadas,
  type EventoOrganizador,
  type OrganizacaoVinculada,
} from "@/types/organizacao";
import type { UsuarioOrganizacao } from "@/types/usuario";
import {
  EVENT_CATEGORIES,
  type AgeRating,
  type ApiEventDetail,
  type ApiEventListItem,
  type ApiEventPage,
  type ApiEventSummary,
  type ApiTicketType,
  type CategorySummary,
  TICKET_MODALITIES,
  type TicketModality,
  type TicketSaleStatus,
  type EventCategory,
  type EventDetails,
  type EventSearchFilters,
  type EventSummary,
  type GetOrganizerEventsParams,
  type HomeEvents,
} from "./events.types";

export type * from "./events.types";

export const SELLING_OUT_THRESHOLD = 0.8;

const CATEGORY_PREFIXES: readonly [string, EventCategory][] = [
  ["festa", "festas"],
  ["balada", "festas"],
  ["cervejada", "festas"],
  ["show", "shows"],
  ["music", "shows"],
  ["festival", "shows"],
  ["concerto", "shows"],
  ["karaoke", "shows"],
  ["palestra", "palestras"],
  ["tecnologia", "palestras"],
  ["workshop", "palestras"],
  ["congresso", "palestras"],
  ["esporte", "esportes"],
  ["campeonato", "esportes"],
  ["torneio", "esportes"],
  ["academic", "academicos"],
  ["simposio", "academicos"],
];

const AGE_RATINGS: readonly AgeRating[] = ["L", "10", "12", "14", "16", "18"];

const SAO_PAULO_OFFSET_MS = -3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function isSoldOut(event: EventSummary): boolean {
  return (
    event.capacity !== null &&
    event.ticketsSold !== null &&
    event.capacity > 0 &&
    event.ticketsSold >= event.capacity
  );
}

export function soldRatio(event: EventSummary): number {
  if (event.capacity === null || event.ticketsSold === null) return 0;
  return event.capacity > 0 ? event.ticketsSold / event.capacity : 0;
}

export interface OrganizerSessionUser {
  id: string;
  organizations?: readonly UsuarioOrganizacao[];
}

/**
 * Resolve as organizações vinculadas à usuária logada a partir de `user.organizations`
 * retornado por `GET /auth/me` (GOL-144 / GOL-145).
 */
export function resolveUserOrganizations(
  user: OrganizerSessionUser | null | undefined,
): OrganizacaoVinculada[] {
  if (!user || !Array.isArray(user.organizations)) return [];
  return toOrganizacoesVinculadas(user.organizations);
}

async function getTicketTypes(eventId: string): Promise<ApiTicketType[]> {
  try {
    const { data } = await apiClient.get<ApiTicketType[]>(
      `/events/${eventId}/ticket-types`,
    );
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function getPublicEventsByOrganization(
  organizerId: string,
  organizerName?: string,
): Promise<EventSummary[]> {
  const params = { organizerId, status: "published" as const, limit: 50 };
  let response: { data: ApiEventPage | ApiEventListItem[] };

  try {
    response = await apiClient.get<ApiEventPage | ApiEventListItem[]>("/events", {
      params,
      skipAuthRedirect: true,
    });
  } catch (error) {
    if (parseApiError(error).status !== 401) throw error;
    response = await apiClient.get<ApiEventPage | ApiEventListItem[]>("/events", {
      params,
      skipAuthRedirect: true,
      headers: { Authorization: "" },
    });
  }

  const items = Array.isArray(response.data) ? response.data : response.data.data;
  const fallback = organizerName ? ({ organizerName } as EventSummary) : undefined;

  return items.map((item) => toListItemSummary(item, fallback));
}

/**
 * Busca os eventos de uma organização vinculada à usuária logada via `GET /events?organizerId=...`.
 * Mescla `capacity` e `ticketsSold` via `GET /events/summary`. Se `capacity` ainda não vier no item,
 * soma `quantity` de `GET /events/:id/ticket-types`.
 */
export async function getOrganizerEvents(
  params: GetOrganizerEventsParams,
): Promise<EventoOrganizador[]> {
  const [{ data }, summaries] = await Promise.all([
    apiClient.get<ApiEventPage | ApiEventListItem[]>("/events", {
      params: { limit: 50, ...params },
    }),
    apiClient
      .get<ApiEventSummary[]>("/events/summary")
      .then((res) => (Array.isArray(res.data) ? res.data : []))
      .catch(() => [] as ApiEventSummary[]),
  ]);

  const summaryById = new Map(summaries.map((s) => [s.id, s]));
  const items = Array.isArray(data) ? data : data.data;

  const enriched = await Promise.all(
    items.map(async (item) => {
      const summary = summaryById.get(item.id);
      const mergedItem: ApiEventListItem = summary
        ? {
            ...item,
            capacity: item.capacity ?? summary.capacity,
            ticketsSold: item.ticketsSold ?? summary.ticketsSold,
          }
        : item;

      if (mergedItem.capacity !== undefined && mergedItem.capacity !== null) {
        return toEventoOrganizador(mergedItem);
      }
      const ticketTypes = await getTicketTypes(item.id);
      return toEventoOrganizador(mergedItem, ticketTypes);
    }),
  );

  return enriched;
}

export function toEventoOrganizador(
  item: ApiEventListItem,
  ticketTypes: readonly ApiTicketType[] = [],
): EventoOrganizador {
  const ticketTypesCapacity = ticketTypes.reduce(
    (sum, ticket) => sum + Math.max(0, Number(ticket.quantity ?? 0)),
    0,
  );
  const capacidade =
    item.capacity !== undefined && item.capacity !== null
      ? Math.max(0, Number(item.capacity))
      : ticketTypesCapacity;
  const ingressosVendidos = Math.max(0, Number(item.ticketsSold ?? 0));

  const cheapestTicket = ticketTypes
    .map((ticket) => ({ ...ticket, price: Number(ticket.price) }))
    .toSorted((a, b) => a.price - b.price)[0];

  const precoMinimo =
    item.minPrice !== null && item.minPrice !== undefined
      ? Number(item.minPrice)
      : (cheapestTicket?.price ?? null);
  const loteMinimo = item.minPriceBatch ?? cheapestTicket?.batch ?? null;

  const local =
    item.venueName && item.venueCity
      ? `${item.venueName} · ${item.venueCity}`
      : (item.venueName ?? item.venueCity ?? "Local a definir");

  return {
    id: item.id,
    nome: item.name,
    descricao: item.description ?? "",
    categoria: toCategory(item.category),
    status: item.status ?? "draft",
    dataInicio: item.startDate,
    dataFim: item.endDate,
    local,
    precoMinimo,
    loteMinimo,
    capacidade,
    ingressosVendidos,
    percentualVendido: calculateSoldPercentage(ingressosVendidos, capacidade),
    photoUrl: item.photoUrl ?? null,
  };
}

export function toDateParam(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Monta os query params enviados para `GET /events`.
 * Nota: `category` no banco é texto livre (ex.: "festa", "Festas", "Música") e a API
 * compara com `ilike` sem curingas. Por isso não enviamos `category` na query string
 * e filtramos localmente após normalizar com `toCategory`.
 */
export function buildEventQueryParams(
  filters: EventSearchFilters,
  now = new Date(),
): Record<string, string | number> {
  const params: Record<string, string | number> = { limit: 100 };
  const search = filters.search?.trim();
  const city = filters.city?.trim();

  if (search) {
    params.search = search;
  }
  if (city) {
    params.city = city;
  }
  if (filters.startDate) {
    const startParam = toDateParam(filters.startDate);
    const endParam = filters.endDate
      ? toDateParam(filters.endDate)
      : startParam;
    params.startDate = startParam;
    params.endDate = endParam;
  } else {
    params.startDate = toDateParam(now);
  }

  return params;
}

const normalizeSearch = (text: string) =>
  text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/**
 * Busca eventos publicados filtrados via `GET /events` com query parameters (GOL-135).
 * Suporta busca textual (nome, descrição ou agremiação), categorias, cidade e intervalo de datas.
 */
export async function searchEvents(
  filters: EventSearchFilters,
  fallbackSummaries: readonly EventSummary[] = [],
  now = new Date(),
): Promise<EventSummary[]> {
  const params = buildEventQueryParams(filters, now);
  const { data } = await apiClient.get<ApiEventPage>("/events", { params });

  const fallbackById = new Map(
    fallbackSummaries.map((summary) => [summary.id, summary]),
  );

  let mapped = (data.data ?? []).map((item) =>
    toListItemSummary(item, fallbackById.get(item.id)),
  );

  const searchTerm = filters.search?.trim()
    ? normalizeSearch(filters.search.trim())
    : "";

  // Caso o usuário tenha pesquisado pelo nome da agremiação/local (que não consta em events.name/description),
  // complementamos com os eventos cujos filtros de data/cidade/categoria batem e cujo organizador/local corresponde.
  if (searchTerm && fallbackSummaries.length > 0) {
    const existingIds = new Set(mapped.map((item) => item.id));
    const extraMatches = fallbackSummaries.filter((event) => {
      if (existingIds.has(event.id)) return false;
      const matchesOrgOrVenue =
        normalizeSearch(event.organizerName).includes(searchTerm) ||
        normalizeSearch(event.venueName).includes(searchTerm);
      if (!matchesOrgOrVenue) return false;
      if (
        filters.city &&
        !normalizeSearch(event.venueName).includes(
          normalizeSearch(filters.city),
        )
      ) {
        return false;
      }
      if (filters.startDate) {
        const startDay = new Date(
          filters.startDate.getFullYear(),
          filters.startDate.getMonth(),
          filters.startDate.getDate(),
        ).getTime();
        const endDateObj = filters.endDate ?? filters.startDate;
        const endDay = new Date(
          endDateObj.getFullYear(),
          endDateObj.getMonth(),
          endDateObj.getDate(),
          23,
          59,
          59,
          999,
        ).getTime();
        const eventStart = new Date(event.startDate).getTime();
        const eventEnd = new Date(event.endDate).getTime();
        if (eventEnd < startDay || eventStart > endDay) return false;
      }
      return true;
    });
    mapped = [...mapped, ...extraMatches];
  }

  mapped = mapped.filter((event) => hasNotEnded(event, now));

  if (filters.categories && filters.categories.length > 0) {
    mapped = mapped.filter((event) =>
      filters.categories!.includes(event.category),
    );
  }

  return mapped;
}

export function hasNotEnded(event: Pick<EventSummary, "endDate">, now = new Date()): boolean {
  return new Date(event.endDate).getTime() > now.getTime();
}

export async function getHomeEvents(now = new Date()): Promise<HomeEvents> {
  const { data } = await apiClient.get<ApiEventSummary[]>("/events/summary");

  const upcoming = data.filter((event) => hasNotEnded(event, now));
  const summaries = upcoming.map(toEventSummary);
  const featuredIds = upcoming
    .filter((event) => event.featured)
    .map((event) => event.id);

  return buildHomeEvents(summaries, featuredIds, now);
}

/**
 * Busca os detalhes completos de um evento publicado via `GET /events/:id`.
 * Cada lote traz `available` (saldo real calculado pela API), que define se está esgotado.
 * `GET /events/summary` é consultado em paralelo (de forma resiliente) só como fallback para
 * inferir lotes esgotados caso a API não envie `available`.
 * No SSR o `apiClient` não enxerga o token (fica no localStorage), então a página repassa o JWT
 * lido do cookie em `options.token`. Assim organizadores conseguem ver eventos não publicados (GOL-186).
 * Se a API rejeitar o token (401, ex.: expirado), refaz a chamada como anônima.
 * Retorna `null` quando o evento não existe, não está publicado (404), o usuário não tem
 * permissão (403) ou o ID é inválido (400).
 */
export async function getEventById(
  id: string,
  options: { token?: string } = {},
): Promise<EventDetails | null> {
  const trimmedId = id.trim();
  if (!trimmedId) return null;

  const path = `/events/${encodeURIComponent(trimmedId)}`;
  const token = options.token?.trim();

  const fetchDetail = async () => {
    if (!token) {
      return apiClient.get<ApiEventDetail>(path, { skipAuthRedirect: true });
    }
    try {
      return await apiClient.get<ApiEventDetail>(path, {
        skipAuthRedirect: true,
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (error) {
      if (parseApiError(error).status !== 401) throw error;
      return apiClient.get<ApiEventDetail>(path, { skipAuthRedirect: true });
    }
  };

  try {
    const [detailResponse, summaryList] = await Promise.all([
      fetchDetail(),
      apiClient
        .get<ApiEventSummary[]>("/events/summary")
        .then((res) => (Array.isArray(res.data) ? res.data : []))
        .catch(() => [] as ApiEventSummary[]),
    ]);

    const matchingSummary = summaryList.find(
      (item) => item.id === detailResponse.data.id,
    );
    return toEventDetails(detailResponse.data, matchingSummary);
  } catch (error) {
    const { status } = parseApiError(error);
    if (status === 404 || status === 403 || status === 400) {
      return null;
    }
    throw error;
  }
}

/**
 * Determina se um lote está esgotado.
 * Quando a API envia `available` (saldo real do lote, já descontando vendas e reservas
 * válidas — GOL-212), ele é a fonte da verdade: esgotado quando `available <= 0`, o mesmo
 * critério que o `POST /orders` usa para recusar a compra.
 *
 * Sem `available` (API antiga), cai na heurística abaixo. Em `ticket_types`, `quantity`
 * representa a capacidade total do lote (default 0), e não o saldo restante:
 * - Um lote com `quantity === 0` (criado sem `quantity`) NÃO é marcado como esgotado.
 * - Se a API informar `soldOut` ou `ticketsSold` no próprio lote, usamos esse valor.
 * - Caso contrário, usamos o resumo do evento (`GET /events/summary`): se o evento atingiu
 *   a capacidade total (`ticketsSold >= capacity`) ou se o menor preço disponível (`minPrice`)
 *   já é maior que o preço deste lote (`quantity > 0`), o lote está esgotado.
 */
export function isTicketTypeSoldOut(
  ticket: ApiTicketType,
  eventSummary?: Pick<ApiEventSummary, "capacity" | "ticketsSold" | "minPrice">,
): boolean {
  if (typeof ticket.available === "number") {
    return ticket.available <= 0;
  }

  if (typeof ticket.soldOut === "boolean") {
    return ticket.soldOut;
  }

  const batchCapacity =
    ticket.quantity !== undefined ? Number(ticket.quantity) : 0;
  if (batchCapacity <= 0) {
    return false;
  }

  if (ticket.ticketsSold !== undefined) {
    return Number(ticket.ticketsSold) >= batchCapacity;
  }

  if (eventSummary) {
    const totalCapacity =
      eventSummary.capacity !== null && eventSummary.capacity !== undefined
        ? Number(eventSummary.capacity)
        : 0;
    const totalSold =
      eventSummary.ticketsSold !== null &&
      eventSummary.ticketsSold !== undefined
        ? Number(eventSummary.ticketsSold)
        : 0;

    if (totalCapacity > 0 && totalSold >= totalCapacity) {
      return true;
    }

    if (
      eventSummary.minPrice !== null &&
      eventSummary.minPrice !== undefined &&
      Number(ticket.price) < Number(eventSummary.minPrice)
    ) {
      return true;
    }
  }

  return false;
}

export function toTicketSaleStatus(
  ticket: Pick<ApiTicketType, "onSale" | "salesStartDate" | "salesEndDate">,
  soldOut: boolean,
  now = new Date(),
): TicketSaleStatus {
  if (soldOut) return "sold-out";
  const end = ticket.salesEndDate ? new Date(ticket.salesEndDate).getTime() : null;
  if (end !== null && end <= now.getTime()) return "closed";
  if (ticket.onSale === true) return "on-sale";
  const start = ticket.salesStartDate ? new Date(ticket.salesStartDate).getTime() : null;
  if (ticket.onSale === false || (start !== null && start > now.getTime())) return "upcoming";
  return "on-sale";
}

export function toEventDetails(
  event: ApiEventDetail,
  eventSummary?: Pick<ApiEventSummary, "capacity" | "ticketsSold" | "minPrice">,
  now = new Date(),
): EventDetails {
  return {
    id: event.id,
    title: event.name,
    tagline: event.edition ?? null,
    description: event.description ?? null,
    category: toCategory(event.category),
    ageRating: toAgeRating(event.ageRating),
    startDate: event.startDate,
    endDate: event.endDate,
    photoUrl: event.photoUrl ?? null,
    venue: event.venue
      ? {
          id: event.venue.id,
          name: event.venue.name,
          address: event.venue.address ?? null,
        }
      : null,
    organizer: event.organization
      ? {
          id: event.organization.id,
          name: event.organization.name,
          description: event.organization.description ?? null,
        }
      : null,
    ticketTypes: (event.ticketTypes ?? []).map((ticket) => ({
      id: ticket.id,
      batch: ticket.batch,
      price: Number(ticket.price),
      modality: toTicketModality(ticket.modality, ticket.batch),
      description: ticket.description?.trim() || null,
      soldOut: isTicketTypeSoldOut(ticket, eventSummary),
      saleStatus: toTicketSaleStatus(ticket, isTicketTypeSoldOut(ticket, eventSummary), now),
      batchName: ticket.batchName ?? null,
      batchState: ticket.batchState ?? null,
      salesStartDate: ticket.salesStartDate ?? null,
      available:
        typeof ticket.available === "number"
          ? Math.max(0, ticket.available)
          : null,
    })),
  };
}

const MODALITY_KEYWORDS: readonly [string, TicketModality][] = [
  ["meia", "meia"],
  ["estudante", "estudante"],
  ["vip", "vip"],
  ["cortesia", "cortesia"],
];

/** A modalidade da API manda, porque é ela que define a fila de venda. O nome só serve quando a API não informa. */
export function toTicketModality(value: string | null | undefined, batch = ""): TicketModality {
  const normalized = (value ?? "").trim().toLowerCase();
  if (TICKET_MODALITIES.includes(normalized as TicketModality)) {
    return normalized as TicketModality;
  }

  const batchText = normalizeSearch(batch);
  const match = MODALITY_KEYWORDS.find(([keyword]) => new RegExp(`\\b${keyword}\\b`).test(batchText));
  return match ? match[1] : "inteira";
}

export function toAgeRating(value: string | null | undefined): AgeRating | null {
  if (!value) return null;
  const normalized = value.trim().toUpperCase();
  return AGE_RATINGS.includes(normalized as AgeRating)
    ? (normalized as AgeRating)
    : null;
}

function toListItemSummary(
  event: ApiEventListItem,
  fallback?: EventSummary,
): EventSummary {
  const venueName =
    event.venueName && event.venueCity
      ? `${event.venueName} · ${event.venueCity}`
      : (event.venueName || event.venueCity || fallback?.venueName || "");

  return {
    id: event.id,
    title: event.name,
    description: event.description ?? undefined,
    category: toCategory(event.category),
    ...(event.organizerId ? { organizerId: event.organizerId } : {}),
    organizerName: event.organizerName || fallback?.organizerName || "Organização Hubee",
    venueName,
    ...(event.venueCity || fallback?.city ? { city: event.venueCity || fallback?.city } : {}),
    startDate: event.startDate,
    endDate: event.endDate,
    price:
      event.minPrice !== null && event.minPrice !== undefined
        ? Number(event.minPrice)
        : (fallback?.price ?? null),
    batchLabel: event.minPriceBatch ?? fallback?.batchLabel ?? undefined,
    capacity:
      event.capacity !== undefined
        ? event.capacity !== null
          ? Number(event.capacity)
          : null
        : (fallback?.capacity ?? null),
    ticketsSold:
      event.ticketsSold !== undefined
        ? event.ticketsSold !== null
          ? Number(event.ticketsSold)
          : null
        : (fallback?.ticketsSold ?? null),
    photoUrl: event.photoUrl ?? fallback?.photoUrl ?? null,
  };
}

function toEventSummary(event: ApiEventSummary): EventSummary {
  const venueName =
    event.venueName && event.venueCity
      ? `${event.venueName} · ${event.venueCity}`
      : (event.venueName || event.venueCity || "");

  return {
    id: event.id,
    title: event.name,
    description: event.description ?? undefined,
    category: toCategory(event.category),
    organizerName: event.organizerName,
    venueName,
    ...(event.venueCity ? { city: event.venueCity } : {}),
    startDate: event.startDate,
    endDate: event.endDate,
    price:
      event.minPrice !== null && event.minPrice !== undefined
        ? Number(event.minPrice)
        : null,
    batchLabel: event.minPriceBatch ?? undefined,
    capacity:
      event.capacity !== null && event.capacity !== undefined
        ? Number(event.capacity)
        : null,
    ticketsSold:
      event.ticketsSold !== null && event.ticketsSold !== undefined
        ? Number(event.ticketsSold)
        : null,
    photoUrl: event.photoUrl ?? null,
  };
}

export function toCategory(value: string | null): EventCategory {
  const text = (value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();

  const match = CATEGORY_PREFIXES.find(([prefix]) => text.startsWith(prefix));
  return match ? match[1] : "outros";
}

function buildHomeEvents(
  events: readonly EventSummary[],
  featuredIds: readonly string[],
  now: Date,
): HomeEvents {
  const upcoming = events.toSorted((a, b) =>
    a.startDate.localeCompare(b.startDate),
  );

  const { start: weekStart, end: weekEnd } = currentWeek(now);
  const available = upcoming.filter((event) => !isSoldOut(event));

  return {
    featured: featuredIds
      .map((id) => available.find((event) => event.id === id))
      .filter((event) => event !== undefined),
    thisWeek: {
      startDate: weekStart.toISOString(),
      endDate: weekEnd.toISOString(),
      events: upcoming.filter((event) => {
        const start = new Date(event.startDate);
        return start >= weekStart && start <= weekEnd;
      }),
    },
    sellingOut: available
      .filter((event) => soldRatio(event) >= SELLING_OUT_THRESHOLD)
      .toSorted((a, b) => soldRatio(b) - soldRatio(a)),
    free: available.filter((event) => event.price === 0),
    categories: EVENT_CATEGORIES.map<CategorySummary>((category) => ({
      category,
      count: upcoming.filter((event) => event.category === category).length,
    })),
    cities: listCities(upcoming),
    upcoming,
  };
}

export function listCities(events: readonly EventSummary[]): string[] {
  const cities = new Map<string, string>();
  for (const event of events) {
    const city = event.city?.trim();
    if (city && !cities.has(normalizeSearch(city))) cities.set(normalizeSearch(city), city);
  }
  return [...cities.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

function currentWeek(now: Date): { start: Date; end: Date } {
  const local = new Date(now.getTime() + SAO_PAULO_OFFSET_MS);
  const todayLocal = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate(),
  );
  const start = new Date(todayLocal - SAO_PAULO_OFFSET_MS);
  return { start, end: new Date(start.getTime() + 7 * DAY_MS - 1) };
}
