"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleAlert, CircleCheck, Calculator, Plus } from "lucide-react";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import type { ResumoPlanejamento } from "@/lib/api/planning";
import type { LoteSugerido } from "@/lib/lotes-sugeridos";
import { cn } from "@/lib/utils";
import type { EstadoResumoPlanejamento } from "@/hooks/useResumoPlanejamento";
import type { LotePayload } from "@/types/lote-ingresso";
import { botaoSecundarioClassName } from "../editor/estilos";
import type { ContextoDatasLote } from "../lotes/lote-datas";
import { LoteFormModal } from "../lotes/lote-form-modal";
import { formatarMoeda, formatarNumero } from "./planejamento.data";
import { coberturaDosLotes, sugerirLoteDoPlano, type CoberturaLotes as Cobertura } from "./vendas.data";

type Tom = "neutro" | "positivo" | "alerta";

const tomClassName: Record<Tom, string> = {
  neutro: "border-hubee-400 bg-[#FFF9E6] dark:border-hubee-400/35 dark:bg-hubee-850",
  positivo: "border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/50",
  alerta: "border-amber-400 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/50",
};

const iconeClassName: Record<Tom, string> = {
  neutro: "bg-hubee-200 text-hubee-800 dark:bg-hubee-400/15 dark:text-hubee-400",
  positivo: "bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300",
  alerta: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200",
};

const ingressos = (quantidade: number) => `${formatarNumero(quantidade)} ${quantidade === 1 ? "ingresso" : "ingressos"}`;

function descrever(cobertura: Cobertura): { tom: Tom; titulo: string; texto: string } {
  switch (cobertura.tipo) {
    case "sem-despesas":
      return {
        tom: "neutro",
        titulo: "Quanto custa esse evento?",
        texto: "Planeje as despesas para saber quantos ingressos pagam o evento antes de abrir as vendas.",
      };
    case "sem-lotes":
      return {
        tom: "neutro",
        titulo: `Despesas planejadas: ${formatarMoeda(cobertura.despesaTotal)}`,
        texto: "Crie os lotes para ver quantos ingressos pagam o evento.",
      };
    case "cobre":
      return {
        tom: "positivo",
        titulo: `Esses lotes pagam o evento com ${ingressos(cobertura.ingressos)} vendidos`,
        texto: `De ${ingressos(cobertura.capacidade)} à venda${
          cobertura.lote ? `, o ${formatarNumero(cobertura.ingressos)}º sai no ${cobertura.lote}` : ""
        }. Despesas planejadas: ${formatarMoeda(cobertura.despesaTotal)}.`,
      };
    case "nao-cobre":
      return {
        tom: "alerta",
        titulo: "Os lotes não pagam o evento",
        texto: `Vendendo os ${ingressos(cobertura.capacidade)}, a receita é ${formatarMoeda(cobertura.receitaMaxima)}: faltam ${formatarMoeda(
          cobertura.falta,
        )} para cobrir as despesas de ${formatarMoeda(cobertura.despesaTotal)}.`,
      };
  }
}

function descreverSugestao(sugestao: LoteSugerido): string {
  return `${sugestao.batch}: ${formatarMoeda(sugestao.price ?? 0)} × ${formatarNumero(sugestao.quantity ?? 0)}`;
}

interface CoberturaLotesProps {
  eventoId: string;
  estado: EstadoResumoPlanejamento;
  /** Sem ele, a sugestão de lote do plano não aparece (ex.: papel de leitura). */
  onCriarLote?: (payload: LotePayload) => Promise<void>;
  /** Esconde o link para a tela de planejamento quando o aviso já está nela. */
  dentroDoPlanejamento?: boolean;
  contextoDatas?: ContextoDatasLote;
  className?: string;
}

export function CoberturaLotes({
  eventoId,
  estado,
  onCriarLote,
  dentroDoPlanejamento = false,
  contextoDatas,
  className,
}: CoberturaLotesProps) {
  const toast = useToast();
  const [sugestaoAberta, setSugestaoAberta] = useState<LoteSugerido | null>(null);

  if (estado.status === "indisponivel") return null;
  if (estado.status === "carregando") {
    return (
      <div aria-hidden="true" className={cn("h-[74px] animate-pulse rounded-xl bg-hubee-neutral-50 dark:bg-white/10", className)} />
    );
  }

  const resumo: ResumoPlanejamento = estado.resumo;
  const cobertura = coberturaDosLotes(resumo.lotes, resumo.despesaTotal);
  const { tom, titulo, texto } = descrever(cobertura);
  const sugestao = onCriarLote ? sugerirLoteDoPlano(resumo.lotes, resumo.despesaTotal, resumo.publicoEsperado) : null;
  const Icone = tom === "positivo" ? CircleCheck : tom === "alerta" ? CircleAlert : Calculator;
  const planejamentoHref = `/meus-eventos/${eventoId}/planejamento`;

  async function criarSugerido(payload: LotePayload) {
    if (!onCriarLote) return;
    await onCriarLote(payload);
    toast.success("Lote criado a partir do planejamento.");
    setSugestaoAberta(null);
  }

  return (
    <section
      aria-label="Planejamento x ingressos"
      aria-live="polite"
      className={cn("flex flex-col gap-3 rounded-xl border px-4 py-3.5 shadow-sm sm:flex-row sm:items-center md:px-5", tomClassName[tom], className)}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span aria-hidden="true" className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", iconeClassName[tom])}>
          <Icone className="size-4.5" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-hubee-800 md:text-base dark:text-hubee-50">{titulo}</p>
          <p className="text-xs text-hubee-750 dark:text-hubee-200">{texto}</p>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
        {sugestao && (
          <Button
            type="button"
            onClick={() => setSugestaoAberta(sugestao)}
            title="Preço e quantidade calculados a partir das despesas e do público esperado"
            className={cn(botaoSecundarioClassName, "h-9 px-3 text-xs")}
          >
            <Plus aria-hidden="true" className="size-3.5" />
            Criar {descreverSugestao(sugestao)}
          </Button>
        )}
        {!dentroDoPlanejamento && (
          <Link
            href={planejamentoHref}
            className="inline-flex h-9 items-center rounded-lg bg-hubee-800 px-3 text-xs font-semibold text-hubee-50 outline-none hover:bg-hubee-900 focus-visible:ring-3 focus-visible:ring-hubee-800 dark:bg-hubee-400 dark:text-hubee-800 dark:hover:bg-hubee-300 dark:focus-visible:ring-hubee-50"
          >
            {cobertura.tipo === "sem-despesas" ? "Planejar orçamento" : "Ver planejamento"}
          </Link>
        )}
      </div>

      {onCriarLote && (
        <LoteFormModal
          open={sugestaoAberta !== null}
          onOpenChange={(aberto) => {
            if (!aberto) setSugestaoAberta(null);
          }}
          lote={null}
          sugestao={sugestaoAberta}
          onSubmit={criarSugerido}
          contexto={contextoDatas}
        />
      )}
    </section>
  );
}
