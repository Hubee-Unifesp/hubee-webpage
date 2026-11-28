"use client";

import { ArrowRight, Info, OctagonAlert, RotateCw, Sparkles, TriangleAlert, type LucideIcon } from "lucide-react";
import type { EstadoAnalise } from "@/hooks/useAnalisePlanejamento";
import { cn } from "@/lib/utils";
import type { AcaoInsight, DespesaPlanejamento, SeveridadeInsight } from "@/types/planejamento";
import { formatarHorario, rotuloAcao, SEVERIDADES } from "./analise.data";
import { botaoPrimarioClassName, botaoSecundarioClassName, botaoTextoClassName, painelClassName, textoSecundarioClassName } from "./estilos";

interface AnalisePlanejamentoProps {
  estado: EstadoAnalise;
  onAnalisar: (assinatura: string) => Promise<void>;
  className?: string;
  despesas: readonly DespesaPlanejamento[];
  assinatura: string;
  onAcao: (acao: AcaoInsight) => void;
}

const ESTILO_SEVERIDADE: Record<SeveridadeInsight, { icone: LucideIcon; caixa: string; icon: string }> = {
  critical: {
    icone: OctagonAlert,
    caixa: "border-[#f3c1c3] bg-[#fdf1f1] dark:border-[#f07186]/30 dark:bg-[#f07186]/8",
    icon: "text-[#c4242a] dark:text-[#f07186]",
  },
  warning: {
    icone: TriangleAlert,
    caixa: "border-hubee-200 bg-hubee-50 dark:border-hubee-400/30 dark:bg-hubee-400/8",
    icon: "text-hubee-750 dark:text-hubee-300",
  },
  info: {
    icone: Info,
    caixa: "border-hubee-neutral-50 bg-white dark:border-white/10 dark:bg-white/[0.02]",
    icon: "text-hubee-neutral-300 dark:text-hubee-neutral-200",
  },
};

export function AnalisePlanejamento({ estado, onAnalisar, className, despesas, assinatura, onAcao }: AnalisePlanejamentoProps) {
  const carregando = estado.status === "carregando";
  const desatualizada = estado.status === "pronto" && estado.assinatura !== assinatura;

  function analisar() {
    return onAnalisar(assinatura);
  }

  return (
    <section aria-labelledby="analise-titulo" aria-busy={carregando} className={cn(painelClassName, "flex min-w-0 flex-col gap-4", className)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="analise-titulo" className="flex items-center gap-2 text-lg font-semibold">
            <Sparkles aria-hidden="true" className="size-5 text-hubee-600 dark:text-hubee-300" />
            Análise do planejamento
          </h2>
          <p className={cn("text-sm", textoSecundarioClassName)}>
            {estado.status === "pronto"
              ? `Analisado às ${formatarHorario(estado.generatedAt)}. Os números vêm do cálculo da Hubee.`
              : "A IA aponta riscos e o que ajustar no orçamento, nos lotes e nos pagamentos."}
          </p>
        </div>
        {estado.status === "pronto" ? (
          <button type="button" onClick={() => void analisar()} className={botaoSecundarioClassName}>
            <RotateCw aria-hidden="true" className="size-4" />
            Analisar de novo
          </button>
        ) : (
          estado.status !== "erro" && (
            <button
              type="button"
              onClick={() => void analisar()}
              disabled={carregando}
              aria-busy={carregando}
              className={cn(botaoPrimarioClassName, "disabled:cursor-not-allowed disabled:opacity-60")}
            >
              <Sparkles aria-hidden="true" className="size-4" />
              {carregando ? "Analisando…" : "Analisar com IA"}
            </button>
          )
        )}
      </div>

      {desatualizada && (
        <p role="status" className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-hubee-100 px-3 py-2 text-sm text-hubee-750 dark:bg-hubee-400/12 dark:text-hubee-300">
          <TriangleAlert aria-hidden="true" className="size-4" />
          A análise pode estar desatualizada: o orçamento mudou depois dela.
          <button type="button" onClick={() => void analisar()} className={cn(botaoTextoClassName, "text-current dark:text-current")}>
            Analisar de novo
          </button>
        </p>
      )}

      {carregando && (
        <div className="flex flex-col gap-3">
          <p role="status" className={cn("text-sm", textoSecundarioClassName)}>
            Analisando o planejamento…
          </p>
          {Array.from({ length: 3 }, (_, index) => (
            <span key={index} aria-hidden="true" className="block h-16 animate-pulse rounded-lg bg-hubee-neutral-50 dark:bg-white/10" />
          ))}
        </div>
      )}

      {estado.status === "erro" && (
        <div role="alert" className="flex flex-col items-start gap-3 rounded-lg border border-hubee-neutral-200 p-4 dark:border-white/15">
          <p className="text-sm">{estado.mensagem}</p>
          <button type="button" onClick={() => void analisar()} className={botaoSecundarioClassName}>
            <RotateCw aria-hidden="true" className="size-4" />
            Tentar de novo
          </button>
        </div>
      )}

      {estado.status === "pronto" &&
        (estado.insights.length === 0 ? (
          <p className="rounded-lg border border-dashed border-hubee-neutral-200 px-4 py-6 text-center text-sm dark:border-white/20">
            A IA não encontrou nada que precise de atenção agora.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {estado.insights.map((insight, index) => {
              const estilo = ESTILO_SEVERIDADE[insight.severity];
              const Icone = estilo.icone;
              const rotulo = insight.action ? rotuloAcao(insight.action, despesas) : null;
              return (
                <li key={index} className={cn("flex gap-3 rounded-lg border p-3", estilo.caixa)}>
                  <Icone aria-hidden="true" className={cn("mt-0.5 size-5 shrink-0", estilo.icon)} />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="text-sm font-semibold">
                      <span className="sr-only">{SEVERIDADES[insight.severity].rotulo}: </span>
                      {insight.title}
                    </p>
                    <p className={cn("text-sm", textoSecundarioClassName)}>{insight.detail}</p>
                    {insight.action && rotulo && (
                      <button
                        type="button"
                        onClick={() => onAcao(insight.action!)}
                        className={cn(botaoTextoClassName, "-ml-2 self-start")}
                      >
                        {rotulo}
                        <ArrowRight aria-hidden="true" className="size-4" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ))}
    </section>
  );
}
