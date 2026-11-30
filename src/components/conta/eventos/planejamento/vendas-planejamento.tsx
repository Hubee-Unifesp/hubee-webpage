"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LoteIngresso, LotePayload } from "@/types/lote-ingresso";
import type { StatusEvento } from "@/types/organizacao";
import type { LotePlanejamento } from "@/types/planejamento";
import type { ContextoDatasLote } from "../lotes/lote-datas";
import { CoberturaLotes } from "./cobertura-lotes";
import { botaoPrimarioClassName, painelClassName, textoSecundarioClassName } from "./estilos";
import { formatarMoeda, formatarNumero } from "./planejamento.data";
import { coberturaDosLotes, progressoEquilibrio, resumirVendas } from "./vendas.data";

interface VendasPlanejamentoProps {
  eventoId: string;
  status: StatusEvento;
  lotes: readonly LotePlanejamento[];
  lotesVenda: readonly LoteIngresso[];
  despesaTotal: number;
  itensDespesa: number;
  publicoEsperado: number | null;
  onCriarLote?: (payload: LotePayload) => Promise<void>;
  contextoDatas?: ContextoDatasLote;
  className?: string;
}

function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className={cn("text-xs font-medium", textoSecundarioClassName)}>{rotulo}</dt>
      <dd className="truncate text-lg font-semibold tabular-nums">{valor}</dd>
      {detalhe && <dd className={cn("text-xs", textoSecundarioClassName)}>{detalhe}</dd>}
    </div>
  );
}

export function VendasPlanejamento({
  eventoId,
  status,
  lotes,
  lotesVenda,
  despesaTotal,
  itensDespesa,
  publicoEsperado,
  onCriarLote,
  contextoDatas,
  className,
}: VendasPlanejamentoProps) {
  const vendas = resumirVendas(lotesVenda);
  const progresso = progressoEquilibrio(vendas.receita, despesaTotal);
  const cobertura = coberturaDosLotes(lotes, despesaTotal);
  const faltamIngressos = cobertura.tipo === "cobre" ? Math.max(0, cobertura.ingressos - vendas.vendidos) : null;
  const percentual = progresso.tipo === "pago" ? 100 : progresso.tipo === "em-andamento" ? progresso.percentual : 0;
  const rascunho = status === "draft";

  const frase =
    progresso.tipo === "sem-despesas"
      ? "Cadastre as despesas para acompanhar quando as vendas pagam o evento."
      : progresso.tipo === "pago"
        ? `As vendas já pagam o evento: sobram ${formatarMoeda(progresso.sobra)}.`
        : `${formatarMoeda(progresso.receita)} de ${formatarMoeda(progresso.despesaTotal)} já entraram. Faltam ${formatarMoeda(progresso.falta)}.`;

  return (
    <section aria-labelledby="vendas-titulo" className={cn(painelClassName, "flex flex-col gap-5", className)}>
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div className="flex flex-col gap-1">
          <h2 id="vendas-titulo" className={cn("text-sm font-semibold", textoSecundarioClassName)}>
            Vendas x planejamento
          </h2>
          <p aria-live="polite" className="text-base font-semibold">
            {frase}
          </p>
          {rascunho && (
            <p className={cn("text-sm", textoSecundarioClassName)}>
              O evento ainda é um rascunho: as vendas começam quando ele for publicado.
            </p>
          )}
        </div>
        {rascunho && (
          <Link href={`/meus-eventos/${eventoId}/editar?etapa=revisao`} className={cn(botaoPrimarioClassName, "shrink-0 self-start")}>
            Revisar e publicar
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        )}
      </div>

      {progresso.tipo !== "sem-despesas" && (
        <div
          role="progressbar"
          aria-label="Receita das vendas sobre as despesas planejadas"
          aria-valuenow={percentual}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuetext={`${percentual}% das despesas pagas pelas vendas`}
          className="h-2.5 w-full overflow-hidden rounded-full bg-hubee-neutral-50 dark:bg-white/10"
        >
          <div
            className={cn(
              "h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none",
              progresso.tipo === "pago" ? "bg-[#247b50] dark:bg-[#4fc98a]" : "bg-hubee-500 dark:bg-hubee-400",
            )}
            style={{ width: `${percentual}%` }}
          />
        </div>
      )}

      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Numero
          rotulo="Ingressos vendidos"
          valor={formatarNumero(vendas.vendidos)}
          detalhe={`de ${formatarNumero(vendas.aVenda)} à venda`}
        />
        <Numero rotulo="Receita das vendas" valor={formatarMoeda(vendas.receita)} />
        <Numero
          rotulo="Despesas planejadas"
          valor={formatarMoeda(despesaTotal)}
          detalhe={`${formatarNumero(itensDespesa)} ${itensDespesa === 1 ? "item" : "itens"}`}
        />
        <Numero
          rotulo="Para pagar o evento"
          valor={
            progresso.tipo === "pago"
              ? "Pago"
              : faltamIngressos === null
                ? "—"
                : `${formatarNumero(faltamIngressos)} ${faltamIngressos === 1 ? "ingresso" : "ingressos"}`
          }
          detalhe={progresso.tipo === "pago" ? "receita cobre as despesas" : faltamIngressos === null ? undefined : "a vender, na ordem dos lotes"}
        />
      </dl>

      {cobertura.tipo !== "sem-despesas" && (
        <CoberturaLotes
          eventoId={eventoId}
          estado={{ status: "pronto", resumo: { publicoEsperado, despesaTotal, itensDespesa, lotes: [...lotes] } }}
          onCriarLote={onCriarLote}
          dentroDoPlanejamento
          contextoDatas={contextoDatas}
          className="shadow-none"
        />
      )}
    </section>
  );
}
