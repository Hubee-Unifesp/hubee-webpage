"use client";

import { forwardRef, useState, type KeyboardEvent } from "react";
import { Check, MoreHorizontal, Pencil, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { DespesaPlanejamento, GrupoDespesa, TotaisDespesas } from "@/types/planejamento";
import { botaoPrimarioClassName, botaoSecundarioClassName, botaoTextoClassName, painelClassName, textoSecundarioClassName } from "./estilos";
import {
  agruparPorCategoria,
  contarPendencias,
  filtrarDespesas,
  formatarMoeda,
  formatarNumero,
  GRUPOS_DESPESA,
  resumoDespesas,
  totaisPorCategoria,
  type FiltroDespesas,
} from "./planejamento.data";

export type AbaDespesas = GrupoDespesa | "todos";

export interface ValoresDespesa {
  quantity: number;
  unitPrice: number;
}

interface DespesasListaProps {
  className?: string;
  despesas: readonly DespesaPlanejamento[];
  totais: TotaisDespesas;
  aba: AbaDespesas;
  filtro: FiltroDespesas;
  busca: string;
  onAbaChange: (aba: AbaDespesas) => void;
  onFiltroChange: (filtro: FiltroDespesas) => void;
  onBuscaChange: (busca: string) => void;
  onAdicionar: (grupo: GrupoDespesa, categoria?: string) => void;
  onSugerir: () => void;
  onEditar: (despesa: DespesaPlanejamento) => void;
  onExcluir: (despesa: DespesaPlanejamento) => void;
  onAlternarCotado: (id: string, quoted: boolean) => void;
  onAlternarPago: (id: string, pago: boolean) => void;
  onEditarValores: (id: string, valores: ValoresDespesa) => void;
}

const CORES_CATEGORIA = [
  "bg-hubee-800 dark:bg-hubee-300",
  "bg-hubee-600",
  "bg-hubee-400",
  "bg-[#2f80d1]",
  "bg-[#1f9d55]",
  "bg-[#c47a2a]",
  "bg-hubee-neutral-200",
];

const pillBase =
  "inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap outline-none transition-colors focus-visible:ring-3 focus-visible:ring-hubee-800 dark:focus-visible:ring-hubee-400";

function Toggle({
  ativo,
  rotuloAtivo,
  rotuloInativo,
  descricao,
  tomInativo,
  onClick,
}: {
  ativo: boolean;
  rotuloAtivo: string;
  rotuloInativo: string;
  descricao: string;
  tomInativo: "neutro" | "pendente";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      aria-label={descricao}
      onClick={onClick}
      className={cn(
        pillBase,
        ativo
          ? "bg-[#dcfae5] text-[#04250e] hover:bg-[#c5f2d3] dark:bg-[#4fc98a]/12 dark:text-[#7fdcab]"
          : tomInativo === "pendente"
            ? "bg-hubee-100 text-hubee-750 hover:bg-hubee-200 dark:bg-hubee-400/12 dark:text-hubee-300"
            : "border border-dashed border-hubee-neutral-200 text-hubee-neutral-300 hover:border-hubee-600 hover:text-hubee-800 dark:border-white/20 dark:text-hubee-neutral-200 dark:hover:border-hubee-400 dark:hover:text-hubee-50",
      )}
    >
      {ativo && <Check aria-hidden="true" className="size-3.5" />}
      {ativo ? rotuloAtivo : rotuloInativo}
    </button>
  );
}

function lerNumero(valor: string): number {
  const texto = valor.trim().replace(/\./g, "").replace(",", ".");
  return texto === "" ? Number.NaN : Number(texto);
}

function paraCampo(valor: number): string {
  return String(valor).replace(".", ",");
}

function ValorEditavel({
  despesa,
  onSalvar,
}: {
  despesa: DespesaPlanejamento;
  onSalvar: (valores: ValoresDespesa) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [quantidade, setQuantidade] = useState("");
  const [valor, setValor] = useState("");
  const q = lerNumero(quantidade);
  const v = lerNumero(valor);
  const valido = Number.isFinite(q) && q >= 0 && Number.isFinite(v) && v >= 0;

  function abrir() {
    setQuantidade(paraCampo(despesa.quantity));
    setValor(paraCampo(despesa.unitPrice));
    setEditando(true);
  }

  function salvar() {
    if (!valido) return;
    setEditando(false);
    if (q !== despesa.quantity || v !== despesa.unitPrice) onSalvar({ quantity: q, unitPrice: v });
  }

  function teclas(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      salvar();
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setEditando(false);
    }
  }

  if (!editando) {
    return (
      <button
        type="button"
        onClick={abrir}
        aria-label={`Editar quantidade e valor de ${despesa.description}`}
        className={cn(
          "group inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs tabular-nums outline-none hover:bg-hubee-100 focus-visible:ring-3 focus-visible:ring-hubee-800 dark:hover:bg-white/10",
          textoSecundarioClassName,
        )}
      >
        {formatarNumero(despesa.quantity)} × {despesa.unitPrice > 0 ? formatarMoeda(despesa.unitPrice) : "a cotar"}
        <Pencil aria-hidden="true" className="size-3 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
      </button>
    );
  }

  const campo =
    "h-8 rounded-md border border-hubee-neutral-200 bg-white px-2 text-right text-sm tabular-nums text-hubee-800 outline-none focus-visible:border-hubee-600 focus-visible:ring-3 focus-visible:ring-hubee-500/30 aria-invalid:border-red-500 dark:border-white/20 dark:bg-black/20 dark:text-hubee-50";

  return (
    <span
      className="inline-flex items-center gap-1.5"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) salvar();
      }}
    >
      <input
        autoFocus
        inputMode="decimal"
        value={quantidade}
        onChange={(event) => setQuantidade(event.target.value)}
        onKeyDown={teclas}
        aria-label={`Quantidade de ${despesa.description}`}
        aria-invalid={!(Number.isFinite(q) && q >= 0)}
        className={cn(campo, "w-16")}
      />
      <span aria-hidden="true" className={textoSecundarioClassName}>
        ×
      </span>
      <span className="relative">
        <span aria-hidden="true" className={cn("pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-xs", textoSecundarioClassName)}>
          R$
        </span>
        <input
          inputMode="decimal"
          value={valor}
          onChange={(event) => setValor(event.target.value)}
          onKeyDown={teclas}
          aria-label={`Valor unitário de ${despesa.description}`}
          aria-invalid={!(Number.isFinite(v) && v >= 0)}
          className={cn(campo, "w-28 pl-7")}
        />
      </span>
      <button
        type="button"
        onClick={salvar}
        disabled={!valido}
        aria-label="Salvar quantidade e valor"
        className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md bg-hubee-800 text-hubee-50 outline-none hover:bg-hubee-900 focus-visible:ring-3 focus-visible:ring-hubee-800 disabled:opacity-50 dark:bg-hubee-400 dark:text-hubee-900"
      >
        <Check aria-hidden="true" className="size-4" />
      </button>
    </span>
  );
}

function Indicador({ rotulo, valor, detalhe, tom }: { rotulo: string; valor: string; detalhe?: string; tom?: "positivo" | "alerta" }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-hubee-50 px-3 py-2.5 dark:bg-white/[0.04]">
      <dt className={cn("text-xs font-medium", textoSecundarioClassName)}>{rotulo}</dt>
      <dd
        className={cn(
          "text-lg font-bold tabular-nums",
          tom === "positivo" && "text-[#1f7a43] dark:text-[#7fdcab]",
          tom === "alerta" && "text-hubee-750 dark:text-hubee-300",
        )}
      >
        {valor}
      </dd>
      {detalhe && <dd className={cn("text-[11px]", textoSecundarioClassName)}>{detalhe}</dd>}
    </div>
  );
}

export const DespesasLista = forwardRef<HTMLElement, DespesasListaProps>(function DespesasLista(
  {
    className,
    despesas,
    totais,
    aba,
    filtro,
    busca,
    onAbaChange,
    onFiltroChange,
    onBuscaChange,
    onAdicionar,
    onSugerir,
    onEditar,
    onExcluir,
    onAlternarCotado,
    onAlternarPago,
    onEditarValores,
  },
  ref,
) {
  const visiveis = filtrarDespesas(despesas, aba, filtro, busca);
  const daAba = aba === "todos" ? despesas : despesas.filter((despesa) => despesa.group === aba);
  const pendencias = contarPendencias(daAba);
  const resumo = resumoDespesas(despesas);
  const categoriasTotais = totaisPorCategoria(despesas).filter((categoria) => categoria.total > 0);
  const corDaCategoria = new Map(
    categoriasTotais.map((categoria, indice) => [categoria.category, CORES_CATEGORIA[Math.min(indice, CORES_CATEGORIA.length - 1)]]),
  );
  const grupos = GRUPOS_DESPESA.filter(({ id }) => aba === "todos" || aba === id);
  const abas: { id: AbaDespesas; rotulo: string; total: number }[] = [
    { id: "todos", rotulo: "Todas", total: totais.total },
    ...GRUPOS_DESPESA.map(({ id, curto }) => ({ id, rotulo: curto, total: totais.porGrupo[id] })),
  ];
  const filtros: { id: FiltroDespesas; rotulo: string; quantidade?: number }[] = [
    { id: "todas", rotulo: "Todos os itens" },
    { id: "a-pagar", rotulo: "A pagar", quantidade: pendencias.aPagar },
    { id: "sem-cotacao", rotulo: "Sem cotação", quantidade: pendencias.semCotacao },
  ];
  const grupoParaAdicionar: GrupoDespesa = aba === "todos" ? "fixed" : aba;
  const percentualPago = resumo.total > 0 ? Math.round((resumo.pago / resumo.total) * 100) : 0;

  return (
    <section ref={ref} aria-labelledby="despesas-titulo" className={cn(painelClassName, "scroll-mt-6 flex min-w-0 flex-col gap-5 px-0 md:px-0", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 md:px-6">
        <div>
          <h2 id="despesas-titulo" className="text-lg font-semibold">
            Despesas
          </h2>
          <p className={cn("text-sm", textoSecundarioClassName)}>
            {totais.itens === 1 ? "1 item" : `${totais.itens} itens`} no orçamento · {totais.cotados} cotados
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onSugerir} className={botaoSecundarioClassName}>
            <Sparkles aria-hidden="true" className="size-4" />
            Montar orçamento com IA
          </button>
          <button type="button" onClick={() => onAdicionar(grupoParaAdicionar)} className={botaoPrimarioClassName}>
            <Plus aria-hidden="true" className="size-4" />
            Adicionar despesa
          </button>
        </div>
      </div>

      {despesas.length > 0 && (
        <div className="flex flex-col gap-3 px-5 md:px-6">
          <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <Indicador rotulo="Total orçado" valor={formatarMoeda(resumo.total)} />
            <Indicador rotulo="Pago" valor={formatarMoeda(resumo.pago)} detalhe={`${percentualPago}% do orçamento`} tom="positivo" />
            <Indicador rotulo="A pagar" valor={formatarMoeda(resumo.aPagar)} />
            <Indicador
              rotulo="A cotar"
              valor={resumo.semCotacao === 1 ? "1 item" : `${resumo.semCotacao} itens`}
              detalhe={resumo.semValor > 0 ? `${resumo.semValor} sem valor definido` : undefined}
              tom={resumo.semCotacao > 0 ? "alerta" : undefined}
            />
          </dl>

          {categoriasTotais.length > 0 && resumo.total > 0 && (
            <div className="flex flex-col gap-2">
              <div
                role="img"
                aria-label={`Divisão do orçamento: ${categoriasTotais
                  .map((categoria) => `${categoria.category} ${Math.round((categoria.total / resumo.total) * 100)}%`)
                  .join(", ")}`}
                className="flex h-2.5 overflow-hidden rounded-full bg-hubee-neutral-50 dark:bg-white/10"
              >
                {categoriasTotais.map((categoria) => (
                  <span
                    key={categoria.category}
                    className={cn("h-full border-r-2 border-white last:border-r-0 dark:border-hubee-850", corDaCategoria.get(categoria.category))}
                    style={{ width: `${(categoria.total / resumo.total) * 100}%` }}
                  />
                ))}
              </div>
              <ul aria-hidden="true" className="flex flex-wrap gap-x-4 gap-y-1">
                {categoriasTotais.map((categoria) => (
                  <li key={categoria.category} className="flex items-center gap-1.5 text-xs">
                    <span className={cn("size-2.5 rounded-full", corDaCategoria.get(categoria.category))} />
                    <span className="font-semibold">{categoria.category}</span>
                    <span className={cn("tabular-nums", textoSecundarioClassName)}>{Math.round((categoria.total / resumo.total) * 100)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div role="tablist" aria-label="Grupo de despesas" className="flex gap-5 overflow-x-auto overflow-y-hidden [scrollbar-width:none] border-b border-hubee-neutral-50 px-5 md:px-6 dark:border-white/10">
        {abas.map(({ id, rotulo, total }) => {
          const selecionada = aba === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selecionada}
              onClick={() => onAbaChange(id)}
              className={cn(
                "-mb-px flex shrink-0 cursor-pointer items-baseline gap-1.5 border-b-2 pt-1 pb-2.5 text-sm outline-none focus-visible:ring-3 focus-visible:ring-hubee-800",
                selecionada
                  ? "border-hubee-800 font-semibold dark:border-hubee-400"
                  : "border-transparent text-hubee-neutral-300 hover:text-hubee-800 dark:text-hubee-neutral-200 dark:hover:text-hubee-50",
              )}
            >
              {rotulo}
              <span className="text-xs font-normal tabular-nums text-hubee-neutral-300 dark:text-hubee-neutral-200">{formatarMoeda(total)}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 px-5 sm:flex-row sm:items-center sm:justify-between md:px-6">
        <div role="group" aria-label="Filtrar itens" className="flex flex-wrap gap-1.5">
          {filtros.map(({ id, rotulo, quantidade }) => {
            const ativo = filtro === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={ativo}
                onClick={() => onFiltroChange(id)}
                className={cn(
                  "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm outline-none transition-colors focus-visible:ring-3 focus-visible:ring-hubee-800",
                  ativo
                    ? "bg-hubee-800 font-semibold text-hubee-50 dark:bg-hubee-50 dark:text-hubee-900"
                    : "bg-hubee-50 text-hubee-800 hover:bg-hubee-100 dark:bg-white/6 dark:text-hubee-50 dark:hover:bg-white/10",
                )}
              >
                {rotulo}
                {quantidade !== undefined && <span className={cn("tabular-nums", !ativo && "text-hubee-neutral-300 dark:text-hubee-neutral-200")}>{quantidade}</span>}
              </button>
            );
          })}
        </div>
        <label className="relative sm:w-64">
          <span className="sr-only">Buscar item, fornecedor ou responsável</span>
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-hubee-neutral-300" />
          <input
            type="search"
            value={busca}
            onChange={(event) => onBuscaChange(event.target.value)}
            placeholder="Buscar item ou fornecedor"
            className="h-9 w-full rounded-md border border-hubee-neutral-50 bg-white pr-3 pl-9 text-sm text-hubee-800 outline-none placeholder:text-hubee-neutral-300 focus-visible:border-hubee-600 focus-visible:ring-3 focus-visible:ring-hubee-500/30 dark:border-white/15 dark:bg-black/20 dark:text-hubee-50"
          />
        </label>
      </div>

      {despesas.length === 0 ? (
        <div className="mx-5 flex flex-col items-center gap-3 rounded-lg border border-dashed border-hubee-neutral-200 px-4 py-10 text-center md:mx-6 dark:border-white/20">
          <p className="text-sm font-semibold">O orçamento ainda está vazio.</p>
          <p className={cn("max-w-md text-sm", textoSecundarioClassName)}>
            A IA pergunta, tema por tema, o que você vai gastar e anota só o que você disser. Você revisa antes de entrar no orçamento.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" onClick={onSugerir} className={botaoPrimarioClassName}>
              <Sparkles aria-hidden="true" className="size-4" />
              Montar orçamento com IA
            </button>
            <button type="button" onClick={() => onAdicionar(grupoParaAdicionar)} className={botaoSecundarioClassName}>
              <Plus aria-hidden="true" className="size-4" />
              Adicionar manualmente
            </button>
          </div>
        </div>
      ) : visiveis.length === 0 ? (
        <div className="mx-5 flex flex-col items-center gap-2 rounded-lg border border-dashed border-hubee-neutral-200 px-4 py-8 text-center md:mx-6 dark:border-white/20">
          <p className="text-sm">
            {filtro === "a-pagar" ? "Tudo pago por aqui." : filtro === "sem-cotacao" ? "Todos os itens já foram cotados." : "Nenhuma despesa encontrada."}
          </p>
          <button
            type="button"
            onClick={() => {
              onFiltroChange("todas");
              onBuscaChange("");
            }}
            className={botaoTextoClassName}
          >
            Ver todos os itens
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-5 px-5 md:px-6">
          {grupos.map(({ id: grupo, label }) => {
            const categorias = agruparPorCategoria(visiveis, grupo);
            if (categorias.length === 0) return null;
            return (
              <div key={grupo} className="flex flex-col gap-3">
                {aba === "todos" && <h3 className={cn("text-xs font-semibold tracking-wide uppercase", textoSecundarioClassName)}>{label}</h3>}
                <div className="flex flex-col gap-3 xl:block xl:columns-2 xl:gap-3 xl:[&>article]:mb-3 xl:[&>article]:break-inside-avoid">
                  {categorias.map(({ category, despesas: itens, subtotal }) => {
                    const percentual = resumo.total > 0 ? Math.round((subtotal / resumo.total) * 100) : 0;
                    return (
                      <article key={category} aria-label={category} className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-hubee-neutral-50 dark:border-white/10">
                        <header className="flex items-center gap-3 border-b border-hubee-neutral-50 bg-hubee-50/70 px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]">
                          <span aria-hidden="true" className={cn("size-3 shrink-0 rounded-full", corDaCategoria.get(category) ?? "bg-hubee-neutral-200")} />
                          <div className="min-w-0 flex-1">
                            <h4 className="truncate text-sm font-semibold">{category}</h4>
                            <p className={cn("text-xs", textoSecundarioClassName)}>
                              {itens.length === 1 ? "1 item" : `${itens.length} itens`} · {percentual}% do orçamento
                            </p>
                          </div>
                          <span className="text-base font-bold tabular-nums">{formatarMoeda(subtotal)}</span>
                          <button
                            type="button"
                            onClick={() => onAdicionar(grupo, category)}
                            aria-label={`Adicionar item em ${category}`}
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-md text-hubee-750 outline-none hover:bg-hubee-100 focus-visible:ring-3 focus-visible:ring-hubee-800 dark:text-hubee-neutral-200 dark:hover:bg-white/10"
                          >
                            <Plus aria-hidden="true" className="size-4" />
                          </button>
                        </header>
                        <ul className="divide-y divide-hubee-neutral-50 dark:divide-white/5">
                          {itens.map((despesa) => {
                            const foraDoOrcamento = despesa.quantity === 0;
                            const pago = despesa.paymentStatus === "pago";
                            const detalhe = [despesa.supplierName, despesa.responsible ? `resp. ${despesa.responsible}` : null, despesa.notes]
                              .filter(Boolean)
                              .join(" · ");
                            return (
                              <li key={despesa.id} className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-hubee-50/50 dark:hover:bg-white/[0.03]">
                                <div className="flex items-start gap-3">
                                  <div className="min-w-0 flex-1">
                                    <button
                                      type="button"
                                      onClick={() => onEditar(despesa)}
                                      className={cn(
                                        "max-w-full cursor-pointer truncate rounded-sm text-left text-sm font-semibold outline-none hover:underline focus-visible:ring-3 focus-visible:ring-hubee-800",
                                        foraDoOrcamento && "text-hubee-neutral-300 dark:text-hubee-neutral-200",
                                      )}
                                    >
                                      {despesa.description}
                                    </button>
                                    {(detalhe || foraDoOrcamento) && (
                                      <p className={cn("truncate text-xs", textoSecundarioClassName)}>{foraDoOrcamento ? "Fora do orçamento" : detalhe}</p>
                                    )}
                                  </div>
                                  <span
                                    className={cn(
                                      "shrink-0 text-sm font-bold tabular-nums",
                                      foraDoOrcamento && "font-normal text-hubee-neutral-300 dark:text-hubee-neutral-200",
                                    )}
                                  >
                                    {formatarMoeda(despesa.amount)}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <ValorEditavel despesa={despesa} onSalvar={(valores) => onEditarValores(despesa.id, valores)} />
                                  <span className="ml-auto flex items-center gap-1.5">
                                    <Toggle
                                      ativo={despesa.quoted}
                                      rotuloAtivo="Cotado"
                                      rotuloInativo="Cotar"
                                      tomInativo="neutro"
                                      descricao={`${despesa.description}: ${despesa.quoted ? "cotado" : "marcar como cotado"}`}
                                      onClick={() => onAlternarCotado(despesa.id, !despesa.quoted)}
                                    />
                                    {!foraDoOrcamento && (
                                      <Toggle
                                        ativo={pago}
                                        rotuloAtivo="Pago"
                                        rotuloInativo="A pagar"
                                        tomInativo="pendente"
                                        descricao={`${despesa.description}: ${pago ? "pago" : "marcar como pago"}`}
                                        onClick={() => onAlternarPago(despesa.id, !pago)}
                                      />
                                    )}
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon-sm"
                                          aria-label={`Mais ações para ${despesa.description}`}
                                          className="cursor-pointer text-hubee-neutral-300 hover:text-hubee-800 dark:text-hubee-neutral-200"
                                        >
                                          <MoreHorizontal aria-hidden="true" className="size-4" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent align="end" className="min-w-40">
                                        <DropdownMenuItem onSelect={() => onEditar(despesa)}>
                                          <Pencil aria-hidden="true" />
                                          Editar detalhes
                                        </DropdownMenuItem>
                                        <DropdownMenuItem variant="destructive" onSelect={() => onExcluir(despesa)}>
                                          <Trash2 aria-hidden="true" />
                                          Excluir
                                        </DropdownMenuItem>
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </span>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </article>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
});
