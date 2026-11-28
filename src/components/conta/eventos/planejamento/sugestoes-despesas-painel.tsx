"use client";

import { useId, useRef, useState } from "react";
import { RotateCw, Sparkles, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { getPlanningAiErrorMessage, getSugestoesDespesas } from "@/lib/api/planning-ai";
import { cn } from "@/lib/utils";
import type { DespesaPlanejamentoPayload } from "@/types/planejamento";
import {
  botaoPrimarioClassName,
  botaoSecundarioClassName,
  campoNumeroClassName,
  seloIaClassName,
  textoSecundarioClassName,
} from "./estilos";
import { formatarMoeda } from "./planejamento.data";
import {
  agruparSugestoes,
  criarItensSugestao,
  estadoCategoria,
  OBSERVACOES_SUGESTOES_MAX,
  paraPayload,
  resumoSelecionado,
  sugestaoValida,
  valorSugestao,
  type ItemSugestao,
} from "./sugestoes.data";

type EstadoSugestoes =
  | { status: "inicial" }
  | { status: "carregando" }
  | { status: "erro"; mensagem: string }
  | { status: "pronto"; itens: ItemSugestao[] };

interface SugestoesDespesasPainelProps {
  eventoId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdicionar: (payloads: DespesaPlanejamentoPayload[]) => Promise<void>;
}

function Carregando() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <p role="status" className={cn("text-sm", textoSecundarioClassName)}>
        Montando o orçamento…
      </p>
      {Array.from({ length: 5 }, (_, index) => (
        <span key={index} aria-hidden="true" className="block h-16 animate-pulse rounded-lg bg-hubee-neutral-50 dark:bg-white/10" />
      ))}
    </div>
  );
}

function lerNumero(valor: string): number {
  return valor.trim() === "" ? Number.NaN : Number(valor.replace(",", "."));
}

export function SugestoesDespesasPainel({ eventoId, open, onOpenChange, onAdicionar }: SugestoesDespesasPainelProps) {
  const observacoesId = useId();
  const openerRef = useRef<HTMLElement | null>(null);
  const [observacoes, setObservacoes] = useState("");
  const [estado, setEstado] = useState<EstadoSugestoes>({ status: "inicial" });
  const [adicionando, setAdicionando] = useState(false);

  const itens = estado.status === "pronto" ? estado.itens : [];
  const grupos = agruparSugestoes(itens);
  const resumo = resumoSelecionado(itens);
  const invalidos = itens.some((item) => item.selecionado && !sugestaoValida(item));
  const carregando = estado.status === "carregando";

  async function gerar() {
    setEstado({ status: "carregando" });
    try {
      const sugestoes = await getSugestoesDespesas(eventoId, observacoes);
      setEstado({ status: "pronto", itens: criarItensSugestao(sugestoes) });
    } catch (error) {
      setEstado({ status: "erro", mensagem: getPlanningAiErrorMessage(error, "sugestoes") });
    }
  }

  function atualizar(alterar: (itens: ItemSugestao[]) => ItemSugestao[]) {
    setEstado((atual) => (atual.status === "pronto" ? { ...atual, itens: alterar(atual.itens) } : atual));
  }

  function alterarItem(chave: string, mudanca: Partial<ItemSugestao>) {
    atualizar((lista) => lista.map((item) => (item.chave === chave ? { ...item, ...mudanca } : item)));
  }

  function marcarCategoria(chaves: readonly string[], selecionado: boolean) {
    atualizar((lista) => lista.map((item) => (chaves.includes(item.chave) ? { ...item, selecionado } : item)));
  }

  async function adicionar() {
    const selecionados = itens.filter((item) => item.selecionado);
    if (selecionados.length === 0 || invalidos) return;
    setAdicionando(true);
    try {
      await onAdicionar(selecionados.map(paraPayload));
      setEstado({ status: "inicial" });
      setObservacoes("");
    } catch {
      return;
    } finally {
      setAdicionando(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(aberto) => !adicionando && onOpenChange(aberto)}>
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content
          data-slot="sugestoes-despesas"
          onOpenAutoFocus={() => {
            openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            openerRef.current?.focus();
          }}
          className="fixed inset-0 z-50 flex flex-col bg-white text-hubee-800 shadow-xl outline-none duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none sm:inset-y-0 sm:right-0 sm:left-auto sm:w-full sm:max-w-xl sm:border-l sm:border-hubee-neutral-50 sm:data-open:slide-in-from-right sm:data-closed:slide-out-to-right dark:bg-hubee-850 dark:text-hubee-50 dark:sm:border-white/10"
        >
          <div className="flex items-start justify-between gap-3 border-b border-hubee-neutral-50 px-5 py-4 dark:border-white/10">
            <div className="flex flex-col gap-1">
              <DialogTitle className="flex items-center gap-2 text-lg font-semibold">
                <Sparkles aria-hidden="true" className="size-5 text-hubee-600 dark:text-hubee-300" />
                Sugestões de despesas com IA
              </DialogTitle>
              <DialogDescription className={cn("text-sm", textoSecundarioClassName)}>
                A IA usa os dados do evento, os lotes e o que já está no orçamento. Nada entra no orçamento sem você confirmar.
              </DialogDescription>
            </div>
            <DialogPrimitive.Close asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Fechar" disabled={adicionando} className="cursor-pointer">
                <X aria-hidden="true" />
              </Button>
            </DialogPrimitive.Close>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">
            <form
              className="flex flex-col gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (!carregando) void gerar();
              }}
            >
              <label htmlFor={observacoesId} className="text-sm font-semibold">
                Conte algo a mais sobre o evento <span className={cn("font-normal", textoSecundarioClassName)}>(opcional)</span>
              </label>
              <textarea
                id={observacoesId}
                value={observacoes}
                maxLength={OBSERVACOES_SUGESTOES_MAX}
                onChange={(event) => setObservacoes(event.target.value)}
                placeholder="Ex.: open bar, 2 DJs, sem segurança contratada"
                rows={3}
                className="w-full resize-none rounded-md border border-hubee-neutral-50 bg-white px-3 py-2 text-sm text-hubee-800 outline-none placeholder:text-hubee-neutral-300 focus-visible:border-hubee-600 focus-visible:ring-3 focus-visible:ring-hubee-500/30 dark:border-white/15 dark:bg-black/20 dark:text-hubee-50"
              />
              <div className="flex items-center justify-between gap-3">
                <span className={cn("text-xs tabular-nums", textoSecundarioClassName)}>
                  {observacoes.length}/{OBSERVACOES_SUGESTOES_MAX}
                </span>
                <button type="submit" disabled={carregando || adicionando} aria-busy={carregando} className={cn(botaoPrimarioClassName, "disabled:cursor-not-allowed disabled:opacity-60")}>
                  {estado.status === "pronto" ? <RotateCw aria-hidden="true" className="size-4" /> : <Sparkles aria-hidden="true" className="size-4" />}
                  {estado.status === "pronto" ? "Gerar de novo" : "Gerar sugestões"}
                </button>
              </div>
            </form>

            {estado.status === "inicial" && (
              <p className={cn("text-sm", textoSecundarioClassName)}>
                Gere as sugestões, escolha o que entra e ajuste quantidade e valor antes de adicionar.
              </p>
            )}

            {estado.status === "carregando" && <Carregando />}

            {estado.status === "erro" && (
              <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-hubee-neutral-200 p-4 dark:border-white/15">
                <p className="text-sm">{estado.mensagem}</p>
                <button type="button" onClick={() => void gerar()} className={botaoSecundarioClassName}>
                  <RotateCw aria-hidden="true" className="size-4" />
                  Tentar de novo
                </button>
              </div>
            )}

            {estado.status === "pronto" && itens.length === 0 && (
              <p role="status" className="rounded-lg border border-dashed border-hubee-neutral-200 px-4 py-8 text-center text-sm dark:border-white/20">
                A IA não encontrou nada novo para sugerir.
              </p>
            )}

            {grupos.map(({ grupo, label, categorias }) => (
              <section key={grupo} aria-label={label} className="flex flex-col gap-3">
                <h3 className={cn("text-xs font-semibold", textoSecundarioClassName)}>{label}</h3>
                {categorias.map((categoria) => {
                  const chaves = categoria.itens.map((item) => item.chave);
                  const marcado = estadoCategoria(categoria.itens);
                  const categoriaId = `${observacoesId}-${categoria.chave}`;
                  return (
                    <div key={categoria.chave} role="group" aria-labelledby={categoriaId} className="overflow-hidden rounded-lg border border-hubee-neutral-50 dark:border-white/10">
                      <div className="flex items-center gap-3 bg-hubee-50 px-3 py-2 dark:bg-white/[0.03]">
                        <Checkbox
                          checked={marcado}
                          onCheckedChange={() => marcarCategoria(chaves, marcado !== true)}
                          aria-label={`Selecionar todos de ${categoria.category}`}
                        />
                        <span id={categoriaId} className="text-sm font-semibold">
                          {categoria.category}
                        </span>
                        <span className={cn("text-xs", textoSecundarioClassName)}>
                          {categoria.itens.length} {categoria.itens.length === 1 ? "item" : "itens"}
                        </span>
                      </div>
                      <ul>
                        {categoria.itens.map((item) => {
                          const valido = sugestaoValida(item);
                          return (
                            <li key={item.chave} className={cn("flex flex-col gap-2 border-t border-hubee-neutral-50/70 px-3 py-3 first:border-t-0 dark:border-white/5", !item.selecionado && "opacity-60")}>
                              <div className="flex items-start gap-3">
                                <Checkbox
                                  className="mt-0.5"
                                  checked={item.selecionado}
                                  onCheckedChange={(valor) => alterarItem(item.chave, { selecionado: valor === true })}
                                  aria-label={`Incluir ${item.description}`}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-semibold">{item.description}</span>
                                    <span className={seloIaClassName}>
                                      <Sparkles aria-hidden="true" className="size-3" />
                                      Estimativa da IA
                                    </span>
                                  </div>
                                  {item.reason && <p className={cn("text-xs", textoSecundarioClassName)}>{item.reason}</p>}
                                  {item.notes && <p className={cn("text-xs italic", textoSecundarioClassName)}>{item.notes}</p>}
                                </div>
                              </div>
                              <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 pl-7">
                                <label className="flex flex-col gap-1 text-xs">
                                  <span className={textoSecundarioClassName}>Quantidade</span>
                                  <input
                                    type="number"
                                    inputMode="decimal"
                                    min={0}
                                    step="any"
                                    value={Number.isNaN(item.quantity) ? "" : item.quantity}
                                    aria-invalid={item.selecionado && !(item.quantity > 0)}
                                    aria-label={`Quantidade de ${item.description}`}
                                    onChange={(event) => alterarItem(item.chave, { quantity: lerNumero(event.target.value) })}
                                    className={campoNumeroClassName}
                                  />
                                </label>
                                <label className="flex flex-col gap-1 text-xs">
                                  <span className={textoSecundarioClassName}>Valor unitário (R$)</span>
                                  <input
                                    type="number"
                                    inputMode="decimal"
                                    min={0}
                                    step="0.01"
                                    value={Number.isNaN(item.unitPrice) ? "" : item.unitPrice}
                                    aria-invalid={item.selecionado && !(item.unitPrice >= 0)}
                                    aria-label={`Valor unitário de ${item.description}`}
                                    onChange={(event) => alterarItem(item.chave, { unitPrice: lerNumero(event.target.value) })}
                                    className={campoNumeroClassName}
                                  />
                                </label>
                                <span className="min-w-24 pb-1.5 text-right text-sm font-semibold tabular-nums">
                                  {valido ? formatarMoeda(valorSugestao(item)) : "—"}
                                </span>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  );
                })}
              </section>
            ))}
          </div>

          {estado.status === "pronto" && itens.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-hubee-neutral-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
              <p className="text-sm tabular-nums" aria-live="polite">
                <span className="font-semibold">
                  {resumo.quantidade} {resumo.quantidade === 1 ? "item" : "itens"}
                </span>{" "}
                · {formatarMoeda(resumo.total)}
                {invalidos && <span className="block text-xs text-red-600 dark:text-red-400">Confira quantidade e valor dos itens marcados.</span>}
              </p>
              <button
                type="button"
                onClick={() => void adicionar()}
                disabled={resumo.quantidade === 0 || invalidos || adicionando}
                aria-busy={adicionando}
                className={cn(botaoPrimarioClassName, "justify-center disabled:cursor-not-allowed disabled:opacity-60")}
              >
                {adicionando
                  ? "Adicionando…"
                  : `Adicionar ${resumo.quantidade} ${resumo.quantidade === 1 ? "despesa" : "despesas"}`}
              </button>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
