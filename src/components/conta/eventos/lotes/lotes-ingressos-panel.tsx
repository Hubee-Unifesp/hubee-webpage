"use client";

import { useState } from "react";
import { CalendarClock, Hand, Lock, MoreHorizontal, Pencil, Plus, RotateCw, Ticket, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatPrice } from "@/components/home/events/format";
import { useLotesEvento } from "@/hooks/useLotesEvento";
import { getApiErrorMessage } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import type { LoteEvento, LoteIngresso, ModoLotes } from "@/types/lote-ingresso";
import { botaoPrimarioClassName, botaoSecundarioClassName, cartaoClassName, hintClassName } from "../editor/estilos";
import { CategoriaFormModal } from "./categoria-form-modal";
import { LoteEventoFormModal } from "./lote-evento-form-modal";
import {
  ESTADO_LOTE_LABEL,
  explicacaoEstado,
  formatarJanelaVendas,
  getVendidos,
  loteFechado,
  MODALIDADE_LABEL,
  modalidadesLivres,
  proximoNomeDeLote,
  resumoDoLote,
  tomEstadoLote,
} from "./lotes.data";

interface LotesIngressosPanelProps {
  eventoId: string;
  /** Papel Leitura ou evento cancelado: só consulta. */
  somenteLeitura: boolean;
  /** Avisa o pai com todas as categorias depois de cada mudança, para revisão e planejamento. */
  onCategoriasChange?: (categorias: LoteIngresso[]) => void;
  /** Muda quando os lotes forem alterados fora do painel; o painel recarrega sem piscar. */
  versao?: string;
}

const MODOS: readonly { id: ModoLotes; titulo: string; descricao: string; icone: typeof CalendarClock }[] = [
  {
    id: "dated",
    titulo: "Por data",
    descricao: "Cada lote abre e fecha nas datas que você definir. Se esgotar antes, o próximo já começa.",
    icone: CalendarClock,
  },
  {
    id: "manual",
    titulo: "Controle manual",
    descricao: "Você encerra o lote quando quiser e o próximo começa na hora. Se esgotar antes, ele vira sozinho.",
    icone: Hand,
  },
];

const TOM_BADGE = {
  ativo: "bg-[#dcfae5] text-[#04250e] dark:bg-[#4fc98a]/12 dark:text-[#7fdcab]",
  espera: "bg-hubee-100 text-hubee-750 dark:bg-hubee-400/12 dark:text-hubee-300",
  fechado: "bg-hubee-neutral-50 text-hubee-neutral-300 dark:bg-white/8 dark:text-hubee-neutral-200",
} as const;

type Confirmacao =
  | { tipo: "encerrar"; lote: LoteEvento; proximo: LoteEvento | null }
  | { tipo: "excluir-lote"; lote: LoteEvento }
  | { tipo: "excluir-categoria"; categoria: LoteIngresso };

export function versaoDosLotes(categorias: readonly Pick<LoteIngresso, "id" | "price" | "quantity">[]): string {
  return categorias.map((categoria) => `${categoria.id}:${categoria.price}:${categoria.quantity}`).join("|");
}

export function LotesIngressosPanel({ eventoId, somenteLeitura, onCategoriasChange, versao }: LotesIngressosPanelProps) {
  const toast = useToast();
  const lotes = useLotesEvento(eventoId, onCategoriasChange, versao);
  const [loteForm, setLoteForm] = useState<{ aberto: boolean; lote: LoteEvento | null }>({ aberto: false, lote: null });
  const [categoriaForm, setCategoriaForm] = useState<{ aberto: boolean; lote: LoteEvento | null; categoria: LoteIngresso | null }>({
    aberto: false,
    lote: null,
    categoria: null,
  });
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const [processando, setProcessando] = useState(false);
  const [mudandoModo, setMudandoModo] = useState(false);

  if (lotes.estado.status === "carregando") {
    return (
      <section aria-busy="true" className={cn(cartaoClassName, "flex flex-col gap-3")}>
        <span className="sr-only" role="status">
          Carregando os lotes.
        </span>
        <span aria-hidden="true" className="block h-6 w-48 animate-pulse rounded bg-hubee-neutral-50 dark:bg-white/10" />
        <span aria-hidden="true" className="block h-40 animate-pulse rounded-lg bg-hubee-neutral-50 dark:bg-white/10" />
      </section>
    );
  }

  if (lotes.estado.status === "erro") {
    return (
      <section role="alert" className={cn(cartaoClassName, "flex flex-col items-start gap-3")}>
        <p className="text-sm">Não foi possível carregar os lotes.</p>
        <Button type="button" onClick={lotes.tentarDeNovo} className={botaoSecundarioClassName}>
          <RotateCw aria-hidden="true" className="size-4" />
          Tentar de novo
        </Button>
      </section>
    );
  }

  const { modo, lotes: lista } = lotes.estado;

  async function executar(acao: () => Promise<unknown>, sucesso: string, falha: string) {
    setProcessando(true);
    try {
      await acao();
      toast.success(sucesso);
      setConfirmacao(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, falha));
    } finally {
      setProcessando(false);
    }
  }

  async function mudarModo(novo: ModoLotes) {
    if (novo === modo || somenteLeitura) return;
    setMudandoModo(true);
    try {
      await lotes.mudarModo(novo);
      toast.success(novo === "manual" ? "Agora você encerra os lotes manualmente." : "Agora os lotes viram pelas datas.");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Não foi possível mudar o modo dos lotes."));
    } finally {
      setMudandoModo(false);
    }
  }

  function confirmarEncerramento(lote: LoteEvento) {
    const proximo = lista.find((item) => item.position > lote.position && !loteFechado(item) && item.categorias.length > 0) ?? null;
    setConfirmacao({ tipo: "encerrar", lote, proximo });
  }

  async function confirmar() {
    if (!confirmacao) return;
    if (confirmacao.tipo === "encerrar") {
      await executar(
        () => lotes.encerrarLote(confirmacao.lote.id),
        confirmacao.proximo ? `${confirmacao.lote.name} encerrado. ${confirmacao.proximo.name} começou a vender.` : `${confirmacao.lote.name} encerrado.`,
        "Não foi possível encerrar o lote.",
      );
    } else if (confirmacao.tipo === "excluir-lote") {
      await executar(() => lotes.excluirLote(confirmacao.lote.id), "Lote excluído.", "Não foi possível excluir o lote.");
    } else {
      await executar(() => lotes.excluirCategoria(confirmacao.categoria.id), "Categoria excluída.", "Não foi possível excluir a categoria.");
    }
  }

  return (
    <section aria-labelledby="lotes-titulo" className={cn(cartaoClassName, "flex flex-col gap-5")}>
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h2 id="lotes-titulo" className="text-base font-semibold">
            Lotes de ingressos
          </h2>
          <p className={cn("mt-0.5", hintClassName)}>
            {somenteLeitura
              ? "Você pode consultar os lotes, mas não alterá-los."
              : "Os lotes vendem em sequência: o público só vê o lote da vez. Cada lote tem suas categorias, como inteira e meia."}
          </p>
        </div>
        {!somenteLeitura && lista.length > 0 && (
          <Button type="button" onClick={() => setLoteForm({ aberto: true, lote: null })} className={cn(botaoPrimarioClassName, "self-start")}>
            <Plus aria-hidden="true" className="size-4" />
            Novo lote
          </Button>
        )}
      </div>

      <fieldset disabled={somenteLeitura || mudandoModo} className="flex flex-col gap-2">
        <legend className="mb-2 text-xs font-semibold">Como os lotes viram</legend>
        <div role="radiogroup" aria-label="Como os lotes viram" className="grid gap-2 sm:grid-cols-2">
          {MODOS.map(({ id, titulo, descricao, icone: Icone }) => {
            const ativo = modo === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={ativo}
                aria-label={`${titulo}: ${descricao}`}
                onClick={() => void mudarModo(id)}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-hubee-800 disabled:cursor-not-allowed disabled:opacity-60",
                  ativo
                    ? "border-hubee-800 bg-hubee-100 dark:border-hubee-400 dark:bg-hubee-400/10"
                    : "border-hubee-200 hover:border-hubee-400 dark:border-hubee-50/15",
                )}
              >
                <Icone aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>
                  <span className="block text-sm font-semibold">{titulo}</span>
                  <span className={cn("block", hintClassName)}>{descricao}</span>
                </span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {lista.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title="Nenhum lote criado"
          description={
            somenteLeitura
              ? "Este evento ainda não possui lotes de ingressos."
              : "O evento precisa de pelo menos um lote com uma categoria para ser publicado."
          }
          action={somenteLeitura ? undefined : { label: "Criar 1º lote", onClick: () => setLoteForm({ aberto: true, lote: null }) }}
        />
      ) : (
        <ol aria-label="Lotes em ordem de venda" className="flex flex-col gap-3">
          {lista.map((lote) => {
            const tom = tomEstadoLote(lote.state);
            const fechado = loteFechado(lote);
            const { vendidos, total } = resumoDoLote(lote);
            const livres = modalidadesLivres(lote);
            const percentual = total > 0 ? Math.round((vendidos / total) * 100) : 0;
            return (
              <li
                key={lote.id}
                className={cn(
                  "flex flex-col gap-3 rounded-xl border p-4",
                  tom === "ativo" ? "border-hubee-400 bg-white shadow-sm dark:bg-hubee-50/5" : "border-hubee-200 bg-white/60 dark:border-hubee-50/10 dark:bg-transparent",
                  fechado && "opacity-75",
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                      tom === "ativo" ? "bg-hubee-400 text-hubee-900" : "bg-hubee-100 text-hubee-750 dark:bg-white/10 dark:text-hubee-200",
                    )}
                  >
                    {fechado ? <Lock className="size-3.5" /> : lote.position}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-semibold break-words">{lote.name}</h3>
                      <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", TOM_BADGE[tom])}>
                        {ESTADO_LOTE_LABEL[lote.state]}
                      </span>
                    </div>
                    <p className={hintClassName}>{explicacaoEstado(lote, modo)}</p>
                    {modo === "dated" && <p className={cn("mt-0.5", hintClassName)}>{formatarJanelaVendas(lote)}</p>}
                  </div>
                  {!somenteLeitura && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" variant="ghost" size="icon-sm" aria-label={`Mais ações do ${lote.name}`} className="cursor-pointer">
                          <MoreHorizontal aria-hidden="true" className="size-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="min-w-44">
                        <DropdownMenuItem onSelect={() => setLoteForm({ aberto: true, lote })}>
                          <Pencil aria-hidden="true" />
                          Editar lote
                        </DropdownMenuItem>
                        {!fechado && (
                          <DropdownMenuItem onSelect={() => confirmarEncerramento(lote)}>
                            <Lock aria-hidden="true" />
                            Encerrar lote
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem variant="destructive" onSelect={() => setConfirmacao({ tipo: "excluir-lote", lote })}>
                          <Trash2 aria-hidden="true" />
                          Excluir lote
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>

                {total > 0 && (
                  <div className="flex flex-col gap-1">
                    <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-hubee-200 dark:bg-hubee-50/15">
                      <div className="h-full rounded-full bg-hubee-600 dark:bg-hubee-400" style={{ width: `${percentual}%` }} />
                    </div>
                    <p className={hintClassName}>
                      {vendidos} de {total} vendidos no lote
                    </p>
                  </div>
                )}

                {lote.categorias.length === 0 ? (
                  <p className={cn("rounded-lg border border-dashed border-hubee-200 px-3 py-3 text-sm dark:border-hubee-50/15", hintClassName)}>
                    Sem categorias. Um lote só vende depois de ter pelo menos uma.
                  </p>
                ) : (
                  <ul aria-label={`Categorias do ${lote.name}`} className="divide-y divide-hubee-200 overflow-hidden rounded-lg border border-hubee-200 dark:divide-hubee-50/10 dark:border-hubee-50/10">
                    {lote.categorias.map((categoria) => {
                      const esgotada = categoria.available <= 0;
                      return (
                        <li key={categoria.id} className="flex items-start gap-3 bg-white px-3 py-2.5 dark:bg-transparent">
                          <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                              {MODALIDADE_LABEL[categoria.modality]}
                              {esgotada && <span className={cn("rounded-full px-2 py-0.5 text-[11px]", TOM_BADGE.fechado)}>Esgotada</span>}
                            </p>
                            <p className={hintClassName}>
                              {getVendidos(categoria)} de {categoria.quantity} vendidos
                              {categoria.description ? ` · ${categoria.description}` : ""}
                            </p>
                          </div>
                          <span className="shrink-0 text-sm font-bold tabular-nums">{formatPrice(categoria.price)}</span>
                          {!somenteLeitura && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Mais ações da categoria ${MODALIDADE_LABEL[categoria.modality]} do ${lote.name}`}
                                  className="-my-1 cursor-pointer"
                                >
                                  <MoreHorizontal aria-hidden="true" className="size-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="min-w-40">
                                <DropdownMenuItem onSelect={() => setCategoriaForm({ aberto: true, lote, categoria })}>
                                  <Pencil aria-hidden="true" />
                                  Editar categoria
                                </DropdownMenuItem>
                                <DropdownMenuItem variant="destructive" onSelect={() => setConfirmacao({ tipo: "excluir-categoria", categoria })}>
                                  <Trash2 aria-hidden="true" />
                                  Excluir categoria
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}

                {!somenteLeitura && !fechado && (
                  <div className="flex flex-wrap gap-2">
                    {livres.length > 0 && (
                      <Button type="button" onClick={() => setCategoriaForm({ aberto: true, lote, categoria: null })} className={botaoSecundarioClassName}>
                        <Plus aria-hidden="true" className="size-4" />
                        Categoria
                      </Button>
                    )}
                    {modo === "manual" && tom === "ativo" && (
                      <Button type="button" onClick={() => confirmarEncerramento(lote)} className={botaoPrimarioClassName}>
                        <Lock aria-hidden="true" className="size-4" />
                        Encerrar e passar para o próximo
                      </Button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <LoteEventoFormModal
        open={loteForm.aberto}
        onOpenChange={(aberto) => setLoteForm((atual) => ({ ...atual, aberto }))}
        lote={loteForm.lote}
        nomeSugerido={proximoNomeDeLote(lista)}
        modo={modo}
        onSubmit={async (payload) => {
          if (loteForm.lote) {
            await lotes.editarLote(loteForm.lote.id, payload);
            toast.success("Lote atualizado.");
          } else {
            await lotes.criarLote(payload);
            toast.success("Lote criado. Agora adicione as categorias.");
          }
          setLoteForm({ aberto: false, lote: null });
        }}
      />
      <CategoriaFormModal
        open={categoriaForm.aberto}
        onOpenChange={(aberto) => setCategoriaForm((atual) => ({ ...atual, aberto }))}
        lote={categoriaForm.lote}
        categoria={categoriaForm.categoria}
        onSubmit={async (payload) => {
          if (categoriaForm.categoria) {
            await lotes.editarCategoria(categoriaForm.categoria.id, payload);
            toast.success("Categoria atualizada.");
          } else if (categoriaForm.lote) {
            await lotes.criarCategoria({ ...payload, batchId: categoriaForm.lote.id });
            toast.success("Categoria adicionada.");
          }
          setCategoriaForm({ aberto: false, lote: null, categoria: null });
        }}
      />
      <Modal
        open={confirmacao !== null}
        onOpenChange={(aberto) => !aberto && !processando && setConfirmacao(null)}
        dismissible={!processando}
        tone="warning"
        title={
          confirmacao?.tipo === "encerrar"
            ? `Encerrar o ${confirmacao.lote.name}?`
            : confirmacao?.tipo === "excluir-lote"
              ? `Excluir o ${confirmacao.lote.name}?`
              : "Excluir categoria?"
        }
        description={
          confirmacao?.tipo === "encerrar"
            ? `Não dá para reabrir um lote encerrado. ${
                confirmacao.proximo ? `O ${confirmacao.proximo.name} começa a vender na hora.` : "Não há outro lote com categorias na fila: as vendas param até você criar um."
              }`
            : confirmacao?.tipo === "excluir-lote"
              ? "O lote e as categorias dele saem do evento. Lotes com ingressos vendidos não podem ser excluídos."
              : "A categoria sai do lote. Categorias com ingressos vendidos não podem ser excluídas."
        }
        footer={
          <>
            <Button
              type="button"
              disabled={processando}
              onClick={() => setConfirmacao(null)}
              className="h-10 cursor-pointer rounded-lg bg-hubee-800 px-5 font-semibold text-hubee-50 hover:bg-hubee-900 focus-visible:ring-hubee-800"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={processando}
              aria-busy={processando}
              onClick={() => void confirmar()}
              className="h-10 cursor-pointer rounded-lg bg-red-600 px-5 font-semibold text-white hover:bg-red-700 focus-visible:ring-red-700"
            >
              {confirmacao?.tipo === "encerrar" ? "Encerrar lote" : "Excluir"}
            </Button>
          </>
        }
      />
    </section>
  );
}
