"use client";

import { useDeferredValue, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RotateCcw, Sparkles, X } from "lucide-react";
import { EventPageShell } from "@/components/eventos/detalhes/event-page-shell";
import {
  availableCategories,
  categoryConfig,
  withSelected,
} from "@/components/home/events/categories.config";
import { EventCard } from "@/components/home/events/event-card";
import type { EventFiltersState } from "@/components/home/events/event-filters-modal";
import {
  EventSearchBar,
  hasActiveModalFilters,
  INITIAL_FILTERS,
} from "@/components/home/events/event-search-bar";
import {
  EventCardSkeleton,
  ListMessage,
} from "@/components/home/events/list-states";
import { Honeycomb, type HoneycombCell } from "@/components/ui/honeycomb";
import { useFilteredEvents } from "@/hooks/useFilteredEvents";
import { useHomeEvents } from "@/hooks/useHomeEvents";
import {
  type EventCategory,
  type EventSummary,
  type HomeEvents,
} from "@/lib/api/events";
import { displayFont as display } from "@/lib/fonts";
import { cn } from "@/lib/utils";

export type EventListSlug = "essa-semana" | "esgotando" | "gratuitos";
const EMPTY_SUMMARIES: readonly EventSummary[] = [];

const hiveCells: readonly HoneycombCell[] = Array.from({ length: 30 * 8 }, (_, index) => {
  const col = index % 30;
  const row = Math.floor(index / 30);
  return [col, row] as const;
}).filter(([col, row]) => (col + row) % 2 === 0);

export interface EventListHeaderInfo {
  firstLine: string;
  secondLine: string;
  title: string;
  subtitle: string;
  shortLabel: string;
}

export const LIST_LABELS: Record<EventListSlug, EventListHeaderInfo> = {
  "essa-semana": {
    firstLine: "EVENTOS",
    secondLine: "DESTA SEMANA",
    title: "Eventos desta semana",
    subtitle: "Confira o que vai rolar nos próximos dias.",
    shortLabel: "Desta semana",
  },
  esgotando: {
    firstLine: "INGRESSOS",
    secondLine: "ESGOTANDO",
    title: "Ingressos esgotando",
    subtitle: "Últimos lotes disponíveis — garanta antes que acabe.",
    shortLabel: "Esgotando",
  },
  gratuitos: {
    firstLine: "EVENTOS",
    secondLine: "GRATUITOS",
    title: "Eventos gratuitos",
    subtitle: "Experiências abertas sem gastar nada.",
    shortLabel: "Gratuitos",
  },
};

const DEFAULT_HEADER_INFO: EventListHeaderInfo = {
  firstLine: "EXPLORAR",
  secondLine: "EVENTOS",
  title: "Explorar Eventos",
  subtitle:
    "Festas, shows, palestras e campeonatos das agremiações perto de você.",
  shortLabel: "Todos",
};

const LIST_TABS: readonly { slug: EventListSlug | null; label: string }[] = [
  { slug: null, label: "Todos os eventos" },
  { slug: "essa-semana", label: LIST_LABELS["essa-semana"].shortLabel },
  { slug: "esgotando", label: LIST_LABELS.esgotando.shortLabel },
  { slug: "gratuitos", label: LIST_LABELS.gratuitos.shortLabel },
];

export function isValidListSlug(value: string | null): value is EventListSlug {
  return (
    value === "essa-semana" || value === "esgotando" || value === "gratuitos"
  );
}

export function getHeaderInfoForList(
  listSlug: EventListSlug | null,
): EventListHeaderInfo {
  return listSlug ? LIST_LABELS[listSlug] : DEFAULT_HEADER_INFO;
}

export function getBaseEventsForList(
  data: HomeEvents,
  listSlug: EventListSlug | null,
): EventSummary[] {
  if (listSlug === "essa-semana") return data.thisWeek.events;
  if (listSlug === "esgotando") return data.sellingOut;
  if (listSlug === "gratuitos") return data.free;
  return data.upcoming;
}

export function toggleCategoryFilter(
  categories: readonly EventCategory[],
  target: EventCategory,
): EventCategory[] {
  return categories.includes(target)
    ? categories.filter((category) => category !== target)
    : [...categories, target];
}

export function AllEventsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const rawLista = searchParams.get("lista");
  const activeListSlug = isValidListSlug(rawLista) ? rawLista : null;

  const { status, data, retry } = useHomeEvents();
  const [query, setQuery] = useState(initialQuery);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<EventFiltersState>(INITIAL_FILTERS);
  const deferredQuery = useDeferredValue(query.trim());

  const filtering = deferredQuery !== "" || hasActiveModalFilters(filters);
  const baseEvents =
    status === "ok"
      ? getBaseEventsForList(data, activeListSlug)
      : EMPTY_SUMMARIES;

  const filteredState = useFilteredEvents({
    enabled: filtering,
    query: deferredQuery,
    filters,
    fallbackSummaries: data?.upcoming ?? EMPTY_SUMMARIES,
  });

  const selectListSlug = (nextSlug: EventListSlug | null) => {
    const nextParams = new URLSearchParams(searchParams.toString());
    if (nextSlug === null) {
      nextParams.delete("lista");
    } else {
      nextParams.set("lista", nextSlug);
    }
    const qs = nextParams.toString();
    router.replace(qs ? `/eventos?${qs}` : "/eventos", { scroll: false });
  };

  const clearListSlug = () => selectListSlug(null);

  const clearAllFilters = () => {
    setQuery("");
    setFilters(INITIAL_FILTERS);
    if (activeListSlug || searchParams.has("q")) {
      router.replace("/eventos", { scroll: false });
    }
  };

  const handleToggleQuickCategory = (category: EventCategory) => {
    setFilters((prev) => ({
      ...prev,
      categories: toggleCategoryFilter(prev.categories, category),
    }));
  };

  const categoryOptions = availableCategories(data);
  const quickCategories = withSelected(categoryOptions, filters.categories);
  const headerInfo = getHeaderInfoForList(activeListSlug);
  const hasFiltersOrQuery = filtering || activeListSlug !== null;

  const isLoading = filtering
    ? filteredState.status === "loading"
    : status === "loading";
  const isError = filtering
    ? filteredState.status === "error"
    : status === "error";
  const handleRetry = filtering ? filteredState.retry : retry;

  const allowedIds = activeListSlug
    ? new Set(baseEvents.map((event) => event.id))
    : null;
  const results = filtering
    ? (filteredState.data ?? []).filter(
        (event) => !allowedIds || allowedIds.has(event.id),
      )
    : baseEvents;

  const singleSelectedCategory =
    filters.categories.length === 1 ? filters.categories[0] : null;
  const sectionHeading =
    singleSelectedCategory && !deferredQuery && !activeListSlug
      ? categoryConfig[singleSelectedCategory].label
      : activeListSlug
        ? headerInfo.title
        : filtering
          ? "Resultados da busca"
          : "Programação completa";

  return (
    <EventPageShell label="Explorar Eventos">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-10 px-4 pt-3 pb-16 sm:px-8 md:gap-12 lg:px-12">
        {/* SEÇÃO 1 — HERO DE EXPLORAR EVENTOS (padrão visual colmeia da Hubee) */}
        <section
          aria-labelledby="explorar-eventos-hero-titulo"
          className="relative isolate overflow-hidden rounded-[32px] bg-hubee-100 px-6 py-10 text-hubee-800 sm:px-10 md:py-14 lg:px-16 lg:py-16 dark:bg-hubee-900 dark:text-hubee-50"
        >
          <Honeycomb
            cells={hiveCells}
            orientation="pointy"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 -z-10 size-full fill-none stroke-hubee-600/15 stroke-[1.5] dark:stroke-hubee-400/[0.04]"
          />
          <Honeycomb
            cells={hiveCells}
            orientation="pointy"
            preserveAspectRatio="xMidYMid slice"
            className="hero-hive-glow absolute inset-0 -z-10 size-full fill-hubee-400/15 stroke-hubee-500 stroke-2 dark:fill-transparent dark:stroke-hubee-400/40"
          />

          <div className="mx-auto flex w-full max-w-4xl flex-col items-center text-center">
            <h1
              id="explorar-eventos-hero-titulo"
              aria-label={headerInfo.title}
              className={cn(
                display.className,
                "text-[clamp(2.75rem,5.8vw,5.5rem)] leading-[0.92] tracking-tight uppercase",
              )}
            >
              <span className="block text-hubee-800 dark:text-hubee-50">
                {headerInfo.firstLine}
              </span>
              <span className="block text-hubee-700 dark:text-hubee-400">
                {headerInfo.secondLine}
              </span>
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-hubee-750 md:text-lg dark:text-hubee-100">
              {headerInfo.subtitle}
            </p>

            {/* Seletor rápido de listas (Todos, Desta semana, Esgotando, Gratuitos) */}
            <div
              role="group"
              aria-label="Recortes da programação"
              className="mt-6 inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full border border-hubee-300/80 bg-hubee-50/90 p-1.5 backdrop-blur-xs dark:border-hubee-50/15 dark:bg-hubee-850/90"
            >
              {LIST_TABS.map((tab) => {
                const isSelected = activeListSlug === tab.slug;
                return (
                  <button
                    key={tab.slug ?? "todos"}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => selectListSlug(tab.slug)}
                    className={cn(
                      "h-9 cursor-pointer rounded-full px-4 text-xs font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-hubee-400 sm:text-sm",
                      isSelected
                        ? "bg-hubee-800 text-hubee-50 dark:bg-hubee-400 dark:text-hubee-900"
                        : "text-hubee-750 hover:bg-hubee-200/70 hover:text-hubee-900 dark:text-hubee-200 dark:hover:bg-hubee-50/10 dark:hover:text-hubee-50",
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Barra de busca + modal de filtros */}
            <div className="mt-6 flex w-full flex-col items-center [&_input]:h-12 sm:[&_input]:h-14 [&_input]:text-base [&>form]:mt-0 [&>form]:max-w-2xl [&>form]:flex-wrap [&>form]:justify-center [&>form>div]:min-w-[170px] [&>form>button]:h-12 sm:[&>form>button]:h-14">
              <EventSearchBar
                query={query}
                onQueryChange={setQuery}
                filters={filters}
                onFiltersChange={setFilters}
                isFiltersOpen={isFiltersOpen}
                onFiltersOpenChange={setIsFiltersOpen}
                onClearAll={clearAllFilters}
                cities={data?.cities ?? []}
                categories={categoryOptions}
              />
            </div>

            {/* Pílulas rápidas de categoria */}
            <div
              role="group"
              aria-label="Filtrar rapidamente por categoria"
              className="mt-5 flex flex-wrap items-center justify-center gap-2"
            >
              {quickCategories.map((category) => {
                const { icon: Icon, label } = categoryConfig[category];
                const isSelected = filters.categories.includes(category);
                return (
                  <button
                    key={category}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleToggleQuickCategory(category)}
                    className={cn(
                      "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-hubee-400",
                      isSelected
                        ? "border-hubee-800 bg-hubee-800 text-hubee-50 dark:border-hubee-400 dark:bg-hubee-400 dark:text-hubee-900"
                        : "border-hubee-300/80 bg-hubee-50/90 text-hubee-800 hover:bg-hubee-200/80 dark:border-hubee-50/15 dark:bg-hubee-850/80 dark:text-hubee-100 dark:hover:bg-hubee-50/10",
                    )}
                  >
                    <Icon aria-hidden="true" strokeWidth={2} className="size-3.5" />
                    {label}
                  </button>
                );
              })}
            </div>

            {activeListSlug && (
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={clearListSlug}
                  aria-label={`Remover filtro de lista ${LIST_LABELS[activeListSlug].title}`}
                  className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-hubee-400 bg-hubee-50 px-3 text-xs font-semibold text-hubee-800 outline-none transition-colors hover:bg-hubee-200 focus-visible:ring-3 focus-visible:ring-hubee-400 dark:border-hubee-50/20 dark:bg-hubee-850 dark:text-hubee-50 dark:hover:bg-hubee-50/10"
                >
                  <Sparkles aria-hidden="true" className="size-3.5" />
                  <span>{LIST_LABELS[activeListSlug].title}</span>
                  <X aria-hidden="true" className="size-3.5 opacity-80" />
                </button>
              </div>
            )}
          </div>
        </section>

        {/* SEÇÃO 2 — RESULTADOS E LISTAGEM DE EVENTOS */}
        {isLoading && (
          <div role="status" aria-live="polite" className="w-full">
            <span className="sr-only">Carregando eventos…</span>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {Array.from({ length: 10 }, (_, idx) => (
                <EventCardSkeleton key={idx} />
              ))}
            </div>
          </div>
        )}

        {isError && (
          <ListMessage
            role="alert"
            title="Não foi possível carregar os eventos"
            description="Verifique sua conexão e tente de novo."
            actionLabel="Tentar novamente"
            onAction={handleRetry}
            variant="outline"
          />
        )}

        {!isLoading &&
          !isError &&
          (results.length === 0 ? (
            <ListMessage
              title="Nenhum evento encontrado"
              description={
                hasFiltersOrQuery
                  ? "Tente outra palavra-chave ou limpe os filtros selecionados."
                  : "Ainda não há eventos publicados no momento."
              }
              actionLabel={
                hasFiltersOrQuery ? "Limpar filtros" : "Voltar ao início"
              }
              onAction={
                hasFiltersOrQuery ? clearAllFilters : () => router.push("/")
              }
              variant="primary"
            />
          ) : (
            <section aria-label="Lista de eventos" className="w-full">
              <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-bold tracking-[0.16em] text-hubee-700 uppercase dark:text-hubee-400">
                    Programação
                  </p>
                  <h2
                    className={cn(
                      display.className,
                      "mt-1 text-3xl leading-none tracking-tight text-hubee-800 uppercase md:text-5xl dark:text-hubee-50",
                    )}
                  >
                    {sectionHeading}
                  </h2>
                  <p
                    role="status"
                    className="mt-1.5 text-xs text-hubee-750 md:text-sm dark:text-hubee-100"
                  >
                    {results.length}{" "}
                    {results.length === 1
                      ? "evento encontrado"
                      : "eventos encontrados"}
                    {deferredQuery && <> para “{deferredQuery}”</>}
                    {filters.categories.length > 0 && (
                      <>
                        {" "}
                        em{" "}
                        {filters.categories
                          .map((cat) => categoryConfig[cat].label)
                          .join(", ")}
                      </>
                    )}
                    {filters.city && <> · {filters.city}</>}
                  </p>
                </div>

                {hasFiltersOrQuery && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 self-start rounded-full border border-hubee-300 bg-transparent px-4 text-xs font-semibold text-hubee-800 transition-colors hover:bg-hubee-200/60 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-hubee-400 sm:self-auto dark:border-hubee-50/20 dark:text-hubee-50 dark:hover:bg-hubee-50/10"
                  >
                    <RotateCcw aria-hidden="true" className="size-3.5" />
                    Limpar filtros
                  </button>
                )}
              </div>

              <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {results.map((event) => (
                  <li key={event.id}>
                    <EventCard
                      event={event}
                      showSalesProgress={activeListSlug === "esgotando"}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
      </div>
    </EventPageShell>
  );
}
