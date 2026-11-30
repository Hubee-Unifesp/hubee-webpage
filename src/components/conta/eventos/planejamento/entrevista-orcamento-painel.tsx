"use client";

import { useId, useRef, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { ChatAssistente } from "@/components/conta/eventos/assistente/chat-assistente";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogDescription, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import type { EnvioAssistente } from "@/lib/assistente-evento";
import { enviarRodadaEntrevista, getPlanningAiErrorMessage } from "@/lib/api/planning-ai";
import { cn } from "@/lib/utils";
import type { DespesaPlanejamento, DespesaPlanejamentoPayload } from "@/types/planejamento";
import {
  aplicarRodadaEntrevista,
  conversaEntrevistaInicial,
  mensagemInicialEntrevista,
  montarRequisicaoEntrevista,
  registrarEnvioEntrevista,
  type ConversaEntrevista,
} from "./entrevista-orcamento";
import {
  botaoPrimarioClassName,
  campoNumeroClassName,
  seloIaClassName,
  textoSecundarioClassName,
} from "./estilos";
import { formatarMoeda } from "./planejamento.data";
import {
  aCotar,
  agruparSugestoes,
  estadoCategoria,
  paraPayload,
  resumoSelecionado,
  sugestaoValida,
  valorSugestao,
  type ItemSugestao,
} from "./sugestoes.data";

interface EntrevistaOrcamentoPainelProps {
  eventoId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdicionar: (payloads: DespesaPlanejamentoPayload[]) => Promise<void>;
  despesas: readonly DespesaPlanejamento[];
}

function lerNumero(valor: string): number {
  return valor.trim() === "" ? Number.NaN : Number(valor.replace(",", "."));
}

function lerValor(valor: string): number | null {
  return valor.trim() === "" ? null : Number(valor.replace(",", "."));
}

export function EntrevistaOrcamentoPainel({ eventoId, open, onOpenChange, onAdicionar, despesas }: EntrevistaOrcamentoPainelProps) {
  const listaId = useId();
  const openerRef = useRef<HTMLElement | null>(null);
  const [conversa, setConversa] = useState<ConversaEntrevista>(() => conversaEntrevistaInicial(despesas));
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ultimoEnvio, setUltimoEnvio] = useState<{ base: ConversaEntrevista; envio: EnvioAssistente } | null>(null);
  const [adicionando, setAdicionando] = useState(false);

  const itens = conversa.itens;
  const grupos = agruparSugestoes(itens);
  const resumo = resumoSelecionado(itens);
  const invalidos = itens.some((item) => item.selecionado && !sugestaoValida(item));

  async function processar(base: ConversaEntrevista, envio: EnvioAssistente) {
    setEnviando(true);
    setErro(null);
    setUltimoEnvio({ base, envio });
    try {
      const resposta = await enviarRodadaEntrevista(eventoId, montarRequisicaoEntrevista(base, envio));
      setConversa((atual) => aplicarRodadaEntrevista(atual, resposta));
      setUltimoEnvio(null);
    } catch (error) {
      setErro(getPlanningAiErrorMessage(error, "entrevista"));
    } finally {
      setEnviando(false);
    }
  }

  function enviar(envio: EnvioAssistente) {
    const base = conversa;
    setConversa(registrarEnvioEntrevista(conversa, envio));
    void processar(base, envio);
  }

  function tentarDeNovo() {
    if (ultimoEnvio) void processar(ultimoEnvio.base, ultimoEnvio.envio);
  }

  function atualizar(alterar: (itens: ItemSugestao[]) => ItemSugestao[]) {
    setConversa((atual) => ({ ...atual, itens: alterar(atual.itens) }));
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
      setConversa(conversaEntrevistaInicial(despesas));
      setUltimoEnvio(null);
      setErro(null);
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
          data-slot="entrevista-orcamento"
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
                Montar orçamento com IA
              </DialogTitle>
              <DialogDescription className={cn("text-sm", textoSecundarioClassName)}>
                A IA pergunta tema por tema e anota só as despesas que você citar. Nada entra no orçamento sem você confirmar.
              </DialogDescription>
            </div>
            <DialogPrimitive.Close asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Fechar" disabled={adicionando} className="cursor-pointer">
                <X aria-hidden="true" />
              </Button>
            </DialogPrimitive.Close>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">
            <ChatAssistente
              mensagens={
                conversa.iniciada || conversa.mensagens.length !== 1
                  ? conversa.mensagens
                  : [{ ...conversa.mensagens[0], texto: mensagemInicialEntrevista(despesas) }]
              }
              enviando={enviando}
              erro={erro}
              podePular={conversa.pergunta !== null && !enviando}
              podeTentarDeNovo={ultimoEnvio !== null && !enviando}
              concluido={conversa.done}
              onEnviar={enviar}
              onTentarDeNovo={tentarDeNovo}
              textos={{
                concluido: "Lembrou de mais algum gasto?",
                placeholderConcluido: "Ex.: vou ter também 2 brigadistas a R$ 250 cada",
                enviando: "A IA está anotando sua resposta...",
              }}
            />

            <section aria-labelledby={listaId} className="flex flex-col gap-3">
              <h3 id={listaId} className="text-sm font-semibold">
                Despesas anotadas {itens.length > 0 && <span className={textoSecundarioClassName}>({itens.length})</span>}
              </h3>

              {itens.length === 0 && (
                <p className={cn("rounded-lg border border-dashed border-hubee-neutral-200 px-4 py-6 text-center text-sm dark:border-white/20", textoSecundarioClassName)}>
                  As despesas que você citar aparecem aqui. Itens sem valor ficam marcados como “a cotar”.
                </p>
              )}

              {grupos.map(({ grupo, label, categorias }) => (
                <section key={grupo} aria-label={label} className="flex flex-col gap-3">
                  <h4 className={cn("text-xs font-semibold", textoSecundarioClassName)}>{label}</h4>
                  {categorias.map((categoria) => {
                    const chaves = categoria.itens.map((item) => item.chave);
                    const marcado = estadoCategoria(categoria.itens);
                    const categoriaId = `${listaId}-${categoria.chave}`;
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
                            const semValor = aCotar(item);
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
                                      {semValor && <span className={seloIaClassName}>A cotar</span>}
                                    </div>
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
                                      placeholder="A cotar"
                                      value={item.unitPrice === null || Number.isNaN(item.unitPrice) ? "" : item.unitPrice}
                                      aria-invalid={item.selecionado && !valido}
                                      aria-label={`Valor unitário de ${item.description}`}
                                      onChange={(event) => alterarItem(item.chave, { unitPrice: lerValor(event.target.value) })}
                                      className={campoNumeroClassName}
                                    />
                                  </label>
                                  <span className="min-w-24 pb-1.5 text-right text-sm font-semibold tabular-nums">
                                    {!valido ? "—" : semValor ? "A cotar" : formatarMoeda(valorSugestao(item))}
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
            </section>
          </div>

          {itens.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-hubee-neutral-50 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
              <p className="text-sm tabular-nums" aria-live="polite">
                <span className="font-semibold">
                  {resumo.quantidade} {resumo.quantidade === 1 ? "item" : "itens"}
                </span>{" "}
                · {formatarMoeda(resumo.total)}
                {resumo.aCotar > 0 && (
                  <span className={cn("block text-xs", textoSecundarioClassName)}>
                    {resumo.aCotar} {resumo.aCotar === 1 ? "item entra" : "itens entram"} com valor zero, para cotar depois.
                  </span>
                )}
                {invalidos && <span className="block text-xs text-red-600 dark:text-red-400">Confira quantidade e valor dos itens marcados.</span>}
              </p>
              <button
                type="button"
                onClick={() => void adicionar()}
                disabled={resumo.quantidade === 0 || invalidos || adicionando || enviando}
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
