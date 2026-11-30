"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCw,
  Sparkles,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import { Modal } from "@/components/modal";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCronogramaPagamentos } from "@/hooks/useCronogramaPagamentos";
import { getApiErrorMessage } from "@/lib/api/errors";
import { getPlanningAiErrorMessage, getSugestoesDeDatas } from "@/lib/api/planning-ai";
import { cn } from "@/lib/utils";
import type { LoteIngresso } from "@/types/lote-ingresso";
import type {
  DespesaPlanejamento,
  EventoPlanejamento,
  ParcelaDespesa,
  ParcelaPayload,
  SugestaoDataIa,
} from "@/types/planejamento";
import {
  agruparPorDia,
  chaveDia,
  diasAteEvento,
  montarMarcos,
  paraDataHora,
  proximosMarcos,
  rotuloDia,
  rotuloMes,
  semanasDoMes,
  type MarcoCalendario,
  type TomMarco,
} from "./calendario.data";
import { totaisDoCronograma } from "./cronograma.data";
import { botaoPrimarioClassName, botaoSecundarioClassName, painelClassName, textoSecundarioClassName } from "./estilos";
import { ParcelaFormModal, type ParcelaInicial } from "./parcela-form-modal";
import { formatarMoeda } from "./planejamento.data";

interface CalendarioPlanejamentoProps {
  eventoId: string;
  evento: EventoPlanejamento;
  lotes: readonly LoteIngresso[];
  despesas: readonly DespesaPlanejamento[];
  onFiltrar: (filtro: "sem-cotacao" | "a-pagar") => void;
}

type EstadoIa =
  | { status: "inicial" }
  | { status: "carregando" }
  | { status: "erro"; mensagem: string }
  | { status: "pronto"; sugestoes: SugestaoDataIa[] };

const DIAS_SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

const TOM_CHIP: Record<TomMarco, string> = {
  evento: "bg-hubee-400 text-hubee-900",
  vendas: "bg-[#e0efff] text-[#0b3a6b] dark:bg-[#5aa9ff]/15 dark:text-[#9ccaff]",
  pago: "bg-[#dcfae5] text-[#04250e] dark:bg-[#4fc98a]/12 dark:text-[#7fdcab]",
  pendente: "bg-hubee-100 text-hubee-800 dark:bg-hubee-400/12 dark:text-hubee-200",
  atrasado: "bg-[#ffe4e0] text-[#a01b20] dark:bg-[#f07186]/15 dark:text-[#f07186]",
  cancelado: "bg-hubee-neutral-50 text-hubee-neutral-300 line-through dark:bg-white/8 dark:text-hubee-neutral-200",
  sugestao: "border border-dashed border-hubee-600/60 text-hubee-750 dark:border-hubee-300/50 dark:text-hubee-200",
};

const TOM_PONTO: Record<TomMarco, string> = {
  evento: "bg-hubee-500",
  vendas: "bg-[#2f80d1]",
  pago: "bg-[#1f9d55]",
  pendente: "bg-hubee-600",
  atrasado: "bg-[#c4242a]",
  cancelado: "bg-hubee-neutral-200",
  sugestao: "border border-hubee-600 bg-transparent",
};

const LEGENDA: { tom: TomMarco; rotulo: string }[] = [
  { tom: "evento", rotulo: "Evento" },
  { tom: "vendas", rotulo: "Vendas e lotes" },
  { tom: "pendente", rotulo: "Pagamento" },
  { tom: "atrasado", rotulo: "Atrasado" },
  { tom: "sugestao", rotulo: "Sugestão" },
];

function Resumo({ rotulo, valor, tom }: { rotulo: string; valor: string; tom?: "negativo" }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className={cn("text-xs font-medium", textoSecundarioClassName)}>{rotulo}</dt>
      <dd className={cn("text-base font-semibold tabular-nums", tom === "negativo" && "text-[#c4242a] dark:text-[#f07186]")}>{valor}</dd>
    </div>
  );
}

function rotuloSituacao(tom: TomMarco): string {
  if (tom === "pago") return "Pago";
  if (tom === "atrasado") return "Atrasada";
  if (tom === "cancelado") return "Cancelada";
  return "A pagar";
}

export function CalendarioPlanejamento({ eventoId, evento, lotes, despesas, onFiltrar }: CalendarioPlanejamentoProps) {
  const toast = useToast();
  const cronograma = useCronogramaPagamentos(eventoId);
  const hoje = useMemo(() => new Date(), []);
  const diaHoje = chaveDia(hoje);
  const [mes, setMes] = useState(() => ({ ano: hoje.getFullYear(), mes: hoje.getMonth() }));
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [ia, setIa] = useState<EstadoIa>({ status: "inicial" });
  const [descartadas, setDescartadas] = useState<ReadonlySet<string>>(new Set());
  const [formAberto, setFormAberto] = useState(false);
  const [emEdicao, setEmEdicao] = useState<ParcelaDespesa | null>(null);
  const [inicial, setInicial] = useState<ParcelaInicial | null>(null);
  const [emExclusao, setEmExclusao] = useState<ParcelaDespesa | null>(null);
  const [excluindo, setExcluindo] = useState(false);

  const parcelas = useMemo(() => (cronograma.status === "pronto" ? cronograma.parcelas : []), [cronograma]);
  const marcos = useMemo(
    () =>
      montarMarcos({ evento, lotes, despesas, parcelas, sugestoesIa: ia.status === "pronto" ? ia.sugestoes : [], hoje }).filter(
        (marco) => !descartadas.has(marco.id),
      ),
    [evento, lotes, despesas, parcelas, ia, hoje, descartadas],
  );
  const porDia = useMemo(() => agruparPorDia(marcos), [marcos]);

  if (cronograma.status === "carregando") {
    return (
      <section aria-busy="true" className={cn(painelClassName, "flex flex-col gap-3")}>
        <span className="sr-only" role="status">
          Carregando o calendário.
        </span>
        <span aria-hidden="true" className="block h-8 w-48 animate-pulse rounded-md bg-hubee-neutral-50 dark:bg-white/10" />
        <span aria-hidden="true" className="block h-96 animate-pulse rounded-lg bg-hubee-neutral-50 dark:bg-white/10" />
      </section>
    );
  }

  if (cronograma.status === "erro") {
    return (
      <section role="alert" className={cn(painelClassName, "flex flex-col items-start gap-3")}>
        <p className="text-sm">Não foi possível carregar o calendário.</p>
        <button type="button" onClick={cronograma.tentarDeNovo} className={botaoPrimarioClassName}>
          <RotateCw aria-hidden="true" className="size-4" />
          Tentar de novo
        </button>
      </section>
    );
  }

  const totais = totaisDoCronograma(parcelas, hoje);
  const semanas = semanasDoMes(mes.ano, mes.mes);
  const faltam = diasAteEvento(evento, hoje);
  const agenda = selecionado ? (porDia.get(selecionado) ?? []) : proximosMarcos(marcos, hoje);

  function mudarMes(delta: number) {
    setMes((atual) => {
      const data = new Date(atual.ano, atual.mes + delta, 1);
      return { ano: data.getFullYear(), mes: data.getMonth() };
    });
  }

  function irParaHoje() {
    setMes({ ano: hoje.getFullYear(), mes: hoje.getMonth() });
    setSelecionado(diaHoje);
  }

  function abrirCriacao(dados: ParcelaInicial | null = null) {
    setEmEdicao(null);
    setInicial(dados);
    setFormAberto(true);
  }

  function abrirEdicao(parcela: ParcelaDespesa) {
    setInicial(null);
    setEmEdicao(parcela);
    setFormAberto(true);
  }

  async function sugerirComIa() {
    setIa({ status: "carregando" });
    try {
      const sugestoes = await getSugestoesDeDatas(eventoId);
      setDescartadas(new Set());
      setIa({ status: "pronto", sugestoes });
      if (sugestoes.length === 0) toast.success("A IA não encontrou datas novas para sugerir.");
    } catch (error) {
      setIa({ status: "erro", mensagem: getPlanningAiErrorMessage(error, "calendario") });
    }
  }

  async function salvar(despesaId: string, payload: ParcelaPayload) {
    if (emEdicao) {
      await cronograma.editarParcela(emEdicao, payload);
      toast.success("Parcela atualizada.");
    } else {
      await cronograma.criarParcela(despesaId, payload);
      toast.success("Parcela agendada no calendário.");
    }
    setFormAberto(false);
  }

  async function alternarPago(parcela: ParcelaDespesa) {
    try {
      await cronograma.editarParcela(parcela, { status: parcela.status === "pago" ? "pendente" : "pago" });
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Não foi possível salvar a parcela."));
    }
  }

  async function excluir() {
    if (!emExclusao) return;
    setExcluindo(true);
    try {
      await cronograma.excluirParcela(emExclusao);
      toast.success("Parcela excluída.");
      setEmExclusao(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Não foi possível excluir a parcela."));
    } finally {
      setExcluindo(false);
    }
  }

  function descartar(marco: MarcoCalendario) {
    setDescartadas((atuais) => new Set([...atuais, marco.id]));
  }

  const diaParaAgendar = selecionado && selecionado >= diaHoje ? selecionado : diaHoje;

  return (
    <section aria-labelledby="calendario-titulo" className={cn(painelClassName, "flex min-w-0 flex-col gap-5 px-0 md:px-0")}>
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 md:px-6">
        <div>
          <h2 id="calendario-titulo" className="text-lg font-semibold">
            Calendário do evento
          </h2>
          <p className={cn("text-sm", textoSecundarioClassName)}>
            {faltam > 1 ? `Faltam ${faltam} dias para o evento` : faltam === 1 ? "O evento é amanhã" : faltam === 0 ? "O evento é hoje" : "O evento já aconteceu"}
            {" · "}
            {parcelas.length === 1 ? "1 parcela agendada" : `${parcelas.length} parcelas agendadas`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void sugerirComIa()}
            disabled={ia.status === "carregando"}
            aria-busy={ia.status === "carregando"}
            className={botaoSecundarioClassName}
          >
            {ia.status === "carregando" ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
            ) : (
              <Sparkles aria-hidden="true" className="size-4" />
            )}
            {ia.status === "carregando" ? "Sugerindo datas…" : ia.status === "pronto" ? "Sugerir de novo" : "Sugerir datas com IA"}
          </button>
          <button type="button" onClick={() => abrirCriacao({ dueDate: paraDataHora(diaParaAgendar) })} className={botaoPrimarioClassName}>
            <Plus aria-hidden="true" className="size-4" />
            Agendar parcela
          </button>
        </div>
      </div>

      {ia.status === "erro" && (
        <p role="alert" className="mx-5 flex items-center gap-2 rounded-lg border border-[#c4242a]/40 bg-[#fff5f3] px-3 py-2 text-sm text-[#a01b20] md:mx-6 dark:border-[#f07186]/40 dark:bg-[#f07186]/5 dark:text-[#f07186]">
          <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
          {ia.mensagem}
        </p>
      )}

      {parcelas.length > 0 && (
        <dl className="mx-5 grid grid-cols-2 gap-4 border-y border-hubee-neutral-50 py-3 sm:grid-cols-4 md:mx-6 dark:border-white/10">
          <Resumo rotulo="Total agendado" valor={formatarMoeda(totais.total)} />
          <Resumo rotulo="Pago" valor={formatarMoeda(totais.pago)} />
          <Resumo rotulo="A pagar" valor={formatarMoeda(totais.aPagar)} />
          <Resumo
            rotulo={totais.quantidadeAtrasadas === 1 ? "1 parcela atrasada" : `${totais.quantidadeAtrasadas} parcelas atrasadas`}
            valor={formatarMoeda(totais.atrasado)}
            tom={totais.quantidadeAtrasadas > 0 ? "negativo" : undefined}
          />
        </dl>
      )}

      <div className="grid min-w-0 gap-5 px-5 md:px-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Mês anterior" onClick={() => mudarMes(-1)} className="cursor-pointer">
                <ChevronLeft aria-hidden="true" />
              </Button>
              <h3 aria-live="polite" className="min-w-40 text-center text-base font-semibold">
                {rotuloMes(mes.ano, mes.mes)}
              </h3>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Próximo mês" onClick={() => mudarMes(1)} className="cursor-pointer">
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={irParaHoje}
                className="h-8 cursor-pointer rounded-md border border-hubee-neutral-200 px-3 text-xs font-semibold outline-none hover:bg-hubee-50 focus-visible:ring-3 focus-visible:ring-hubee-800 dark:border-white/20 dark:hover:bg-white/5"
              >
                Hoje
              </button>
              <button
                type="button"
                onClick={() => {
                  const inicio = new Date(evento.startDate);
                  setMes({ ano: inicio.getFullYear(), mes: inicio.getMonth() });
                  setSelecionado(chaveDia(inicio));
                }}
                className="h-8 cursor-pointer rounded-md bg-hubee-400 px-3 text-xs font-semibold text-hubee-900 outline-none hover:bg-hubee-300 focus-visible:ring-3 focus-visible:ring-hubee-800"
              >
                Ir para o evento
              </button>
            </div>
          </div>

          <ul aria-label="Legenda" className="flex flex-wrap gap-x-4 gap-y-1">
            {LEGENDA.map(({ tom, rotulo }) => (
              <li key={tom} className={cn("flex items-center gap-1.5 text-xs", textoSecundarioClassName)}>
                <span aria-hidden="true" className={cn("size-2.5 rounded-full", TOM_PONTO[tom])} />
                {rotulo}
              </li>
            ))}
          </ul>

          <div className="overflow-hidden rounded-lg border border-hubee-neutral-50 dark:border-white/10">
            <div aria-hidden="true" className="grid grid-cols-7 bg-hubee-50 text-center text-[11px] font-semibold tracking-wide text-hubee-neutral-300 uppercase dark:bg-white/[0.03] dark:text-hubee-neutral-200">
              {DIAS_SEMANA.map((dia) => (
                <span key={dia} className="py-2">
                  {dia}
                </span>
              ))}
            </div>
            <div role="grid" aria-label={`Calendário de ${rotuloMes(mes.ano, mes.mes)}`} className="flex flex-col">
              {semanas.map((semana) => (
                <div key={semana[0].chave} role="row" className="grid grid-cols-7 border-t border-hubee-neutral-50 dark:border-white/10">
                  {semana.map((dia) => {
                    const doDia = porDia.get(dia.chave) ?? [];
                    const ehHoje = dia.chave === diaHoje;
                    const ehEvento = doDia.some((marco) => marco.tipo === "evento");
                    const ativo = selecionado === dia.chave;
                    const visiveis = doDia.filter((marco) => marco.tipo !== "evento");
                    return (
                      <div key={dia.chave} role="gridcell" aria-selected={ativo} className="border-l border-hubee-neutral-50 first:border-l-0 dark:border-white/10">
                        <button
                          type="button"
                          onClick={() => setSelecionado(ativo ? null : dia.chave)}
                          aria-label={`${rotuloDia(dia.chave)}${doDia.length ? `, ${doDia.length === 1 ? "1 item" : `${doDia.length} itens`}` : ""}`}
                          className={cn(
                            "flex h-full min-h-16 w-full cursor-pointer flex-col gap-1 p-1 text-left outline-none transition-colors focus-visible:ring-3 focus-visible:ring-hubee-800 focus-visible:ring-inset sm:min-h-24 sm:p-1.5",
                            !dia.doMes && "bg-hubee-neutral-25/60 text-hubee-neutral-200 dark:bg-black/10",
                            ehEvento && "bg-hubee-400/25 dark:bg-hubee-400/10",
                            ativo ? "bg-hubee-100 ring-2 ring-hubee-800 ring-inset dark:bg-white/10 dark:ring-hubee-400" : "hover:bg-hubee-50 dark:hover:bg-white/5",
                          )}
                        >
                          <span
                            className={cn(
                              "flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                              ehHoje && "bg-hubee-800 text-hubee-50 dark:bg-hubee-400 dark:text-hubee-900",
                              ehEvento && !ehHoje && "text-hubee-900 dark:text-hubee-300",
                            )}
                          >
                            {dia.data.getDate()}
                          </span>
                          {ehEvento && (
                            <span className="hidden truncate rounded bg-hubee-400 px-1 text-[10px] font-bold text-hubee-900 sm:block">Evento</span>
                          )}
                          <span className="flex flex-wrap gap-0.5 sm:hidden">
                            {visiveis.slice(0, 4).map((marco) => (
                              <span key={marco.id} aria-hidden="true" className={cn("size-1.5 rounded-full", TOM_PONTO[marco.tom])} />
                            ))}
                          </span>
                          <span className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                            {visiveis.slice(0, 2).map((marco) => (
                              <span key={marco.id} className={cn("truncate rounded px-1 py-px text-[10px] leading-tight font-semibold", TOM_CHIP[marco.tom])}>
                                {marco.tipo === "parcela" && marco.valor !== undefined ? formatarMoeda(marco.valor) : marco.titulo}
                              </span>
                            ))}
                            {visiveis.length > 2 && (
                              <span className={cn("px-1 text-[10px] font-semibold", textoSecundarioClassName)}>+{visiveis.length - 2}</span>
                            )}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside aria-labelledby="agenda-titulo" className="flex min-w-0 flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 id="agenda-titulo" className="text-sm font-semibold">
              {selecionado ? rotuloDia(selecionado) : "Próximas datas"}
            </h3>
            {selecionado && (
              <button type="button" onClick={() => setSelecionado(null)} className={cn("cursor-pointer text-xs font-semibold underline-offset-2 hover:underline", textoSecundarioClassName)}>
                Ver próximas
              </button>
            )}
          </div>

          {agenda.length === 0 ? (
            <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-hubee-neutral-200 p-4 text-sm dark:border-white/20">
              <p>{selecionado ? "Nada marcado neste dia." : "Nada pendente nos próximos dias."}</p>
              {(!selecionado || selecionado >= diaHoje) && (
                <button type="button" onClick={() => abrirCriacao({ dueDate: paraDataHora(diaParaAgendar) })} className={botaoSecundarioClassName}>
                  <Plus aria-hidden="true" className="size-4" />
                  Agendar parcela {selecionado ? "neste dia" : ""}
                </button>
              )}
            </div>
          ) : (
            <ol className="flex flex-col gap-2">
              {agenda.map((marco) => (
                <li key={marco.id}>
                  <ItemAgenda
                    marco={marco}
                    mostrarData={!selecionado}
                    diaParaAgendar={diaParaAgendar}
                    onAlternarPago={alternarPago}
                    onEditar={abrirEdicao}
                    onExcluir={setEmExclusao}
                    onAgendar={abrirCriacao}
                    onFiltrar={onFiltrar}
                    onDescartar={descartar}
                  />
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>

      <ParcelaFormModal
        open={formAberto}
        onOpenChange={setFormAberto}
        parcela={emEdicao}
        inicial={inicial}
        despesas={despesas}
        parcelas={parcelas}
        onSubmit={salvar}
      />
      <Modal
        open={emExclusao !== null}
        onOpenChange={(open) => !open && setEmExclusao(null)}
        dismissible={!excluindo}
        tone="warning"
        title="Excluir parcela?"
        description={emExclusao ? `A parcela de ${formatarMoeda(emExclusao.amount)} de "${emExclusao.expenseDescription}" sai do calendário.` : ""}
        footer={
          <>
            <Button
              type="button"
              disabled={excluindo}
              onClick={() => setEmExclusao(null)}
              className="h-10 cursor-pointer rounded-lg bg-hubee-800 px-5 font-semibold text-hubee-50 hover:bg-hubee-900 focus-visible:ring-hubee-800"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={excluindo}
              aria-busy={excluindo}
              onClick={() => void excluir()}
              className="h-10 cursor-pointer rounded-lg bg-red-600 px-5 font-semibold text-white hover:bg-red-700 focus-visible:ring-red-700"
            >
              Excluir parcela
            </Button>
          </>
        }
      />
    </section>
  );
}

interface ItemAgendaProps {
  marco: MarcoCalendario;
  mostrarData: boolean;
  diaParaAgendar: string;
  onAlternarPago: (parcela: ParcelaDespesa) => void;
  onEditar: (parcela: ParcelaDespesa) => void;
  onExcluir: (parcela: ParcelaDespesa) => void;
  onAgendar: (dados: ParcelaInicial) => void;
  onFiltrar: (filtro: "sem-cotacao" | "a-pagar") => void;
  onDescartar: (marco: MarcoCalendario) => void;
}

const formatarDiaCurto = new Intl.DateTimeFormat("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });

function ItemAgenda({ marco, mostrarData, diaParaAgendar, onAlternarPago, onEditar, onExcluir, onAgendar, onFiltrar, onDescartar }: ItemAgendaProps) {
  const sugestao = marco.tipo === "regra" || marco.tipo === "ia";
  const [ano, mes, dia] = marco.dia.split("-").map(Number);
  const data = formatarDiaCurto.format(new Date(ano, mes - 1, dia)).replace(/\./g, "");
  const Icone = marco.tipo === "evento" ? CalendarCheck : marco.tipo === "vendas" || marco.tipo === "lote" ? Ticket : marco.tipo === "ia" ? Sparkles : marco.tipo === "regra" ? (marco.tom === "atrasado" ? AlertTriangle : Lightbulb) : null;

  return (
    <article
      className={cn(
        "flex flex-col gap-2 rounded-lg border p-3",
        sugestao ? "border-dashed border-hubee-600/50 bg-hubee-50/60 dark:border-hubee-300/30 dark:bg-white/[0.03]" : "border-hubee-neutral-50 dark:border-white/10",
        marco.tom === "atrasado" && "border-[#c4242a]/50 bg-[#fff5f3] dark:border-[#f07186]/40 dark:bg-[#f07186]/5",
      )}
    >
      <div className="flex items-start gap-2">
        {Icone ? (
          <Icone aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-hubee-750 dark:text-hubee-300" />
        ) : (
          <span aria-hidden="true" className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", TOM_PONTO[marco.tom])} />
        )}
        <div className="min-w-0 flex-1">
          {mostrarData && <p className={cn("text-[11px] font-semibold uppercase", textoSecundarioClassName)}>{data}</p>}
          {sugestao && (
            <p className="text-[11px] font-semibold text-hubee-750 dark:text-hubee-300">{marco.tipo === "ia" ? "Sugestão da IA" : "Sugestão"}</p>
          )}
          <p className={cn("text-sm font-semibold break-words", marco.tom === "cancelado" && "line-through")}>{marco.titulo}</p>
          {marco.detalhe && <p className={cn("text-xs", textoSecundarioClassName)}>{marco.detalhe}</p>}
        </div>
        {marco.valor !== undefined && marco.tipo !== "regra" && (
          <span className="shrink-0 text-sm font-semibold tabular-nums">{formatarMoeda(marco.valor)}</span>
        )}
        {marco.tipo === "ia" && (
          <Button type="button" variant="ghost" size="icon-sm" aria-label={`Descartar sugestão: ${marco.titulo}`} onClick={() => onDescartar(marco)} className="-mt-1 -mr-1 cursor-pointer">
            <X aria-hidden="true" />
          </Button>
        )}
      </div>

      {marco.parcela && (
        <div className="flex items-center gap-2 pl-6">
          {marco.tom === "cancelado" ? (
            <span className={cn("inline-flex h-6 items-center rounded-full px-2 text-xs font-semibold", TOM_CHIP.cancelado)}>Cancelada</span>
          ) : (
            <button
              type="button"
              aria-pressed={marco.tom === "pago"}
              aria-label={`${marco.titulo}: ${marco.tom === "pago" ? "paga" : "marcar como paga"}`}
              onClick={() => marco.parcela && onAlternarPago(marco.parcela)}
              className={cn("inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2 text-xs font-semibold outline-none focus-visible:ring-3 focus-visible:ring-hubee-800", TOM_CHIP[marco.tom])}
            >
              {marco.tom === "pago" && <Check aria-hidden="true" className="size-3.5" />}
              {marco.tom === "atrasado" && <AlertTriangle aria-hidden="true" className="size-3.5" />}
              {rotuloSituacao(marco.tom)}
            </button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon-sm" aria-label={`Mais ações para a parcela de ${marco.titulo}`} className="ml-auto cursor-pointer">
                <MoreHorizontal aria-hidden="true" className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-40">
              <DropdownMenuItem onSelect={() => marco.parcela && onEditar(marco.parcela)}>
                <Pencil aria-hidden="true" />
                Editar ou mudar data
              </DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={() => marco.parcela && onExcluir(marco.parcela)}>
                <Trash2 aria-hidden="true" />
                Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      {marco.acao?.tipo === "filtrar" && (
        <button type="button" onClick={() => marco.acao?.tipo === "filtrar" && onFiltrar(marco.acao.filtro)} className={cn(botaoSecundarioClassName, "ml-6 self-start")}>
          {marco.acao.filtro === "sem-cotacao" ? "Ver itens sem cotação" : "Ver itens a pagar"}
        </button>
      )}

      {marco.acao?.tipo === "agendar" && (
        <ul className="ml-6 flex flex-col divide-y divide-hubee-neutral-50 rounded-md border border-hubee-neutral-50 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-transparent">
          {marco.acao.despesas.map((despesa) => (
            <li key={despesa.id} className="flex items-center gap-2 px-2.5 py-1.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold">{despesa.descricao}</span>
                <span className={cn("block text-[11px] tabular-nums", textoSecundarioClassName)}>{formatarMoeda(despesa.restante)} sem data</span>
              </span>
              <button
                type="button"
                onClick={() => onAgendar({ expenseId: despesa.id, amount: despesa.restante, dueDate: paraDataHora(diaParaAgendar) })}
                className="h-7 shrink-0 cursor-pointer rounded-md bg-hubee-800 px-2.5 text-xs font-semibold text-hubee-50 outline-none hover:bg-hubee-900 focus-visible:ring-3 focus-visible:ring-hubee-800 dark:bg-hubee-400 dark:text-hubee-900"
              >
                Agendar
              </button>
            </li>
          ))}
        </ul>
      )}

      {marco.acao?.tipo === "agendar-ia" && (
        <button
          type="button"
          onClick={() =>
            marco.acao?.tipo === "agendar-ia" &&
            onAgendar({ expenseId: marco.acao.despesaId, amount: marco.acao.valor, dueDate: paraDataHora(marco.dia) })
          }
          className={cn(botaoPrimarioClassName, "ml-6 self-start")}
        >
          <Plus aria-hidden="true" className="size-4" />
          Agendar esta parcela
        </button>
      )}
    </article>
  );
}
