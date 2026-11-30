"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Calculator, CalendarClock, Loader2, Sparkles, Wallet } from "lucide-react";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { EstadoResumoPlanejamento } from "@/hooks/useResumoPlanejamento";
import { getApiErrorMessage } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import { formatarMoeda, formatarNumero } from "../planejamento/planejamento.data";
import { precoMinimoPorPessoa } from "../planejamento/vendas.data";
import {
  acoesEtapaClassName,
  botaoPrimarioClassName,
  botaoSecundarioClassName,
  botaoTextoClassName,
  cartaoClassName,
  hintClassName,
  inputClassName,
  labelClassName,
} from "./estilos";

interface PlanejamentoEtapaProps {
  eventoId: string;
  estado: EstadoResumoPlanejamento;
  onDefinirPublico: (publico: number) => Promise<void>;
  somenteLeitura: boolean;
  onVoltar: () => void;
  onContinuar: () => void;
}

const recursos = [
  { icon: Wallet, texto: "Despesas fixas, variáveis e de divulgação, com fornecedores e cotações" },
  { icon: Sparkles, texto: "Sugestões de despesas e análise do orçamento com IA" },
  { icon: CalendarClock, texto: "Cronograma de pagamentos até o dia do evento" },
];

function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-hubee-200 bg-white p-3.5 dark:border-hubee-50/10 dark:bg-hubee-900">
      <dt className="text-xs font-medium text-hubee-neutral-300 dark:text-hubee-200">{rotulo}</dt>
      <dd className="truncate font-heading text-xl font-bold tabular-nums">{valor}</dd>
      <dd className={hintClassName}>{detalhe}</dd>
    </div>
  );
}

function PublicoEsperadoForm({
  publicoAtual,
  onSalvar,
}: {
  publicoAtual: number | null;
  onSalvar: (publico: number) => Promise<void>;
}) {
  const toast = useToast();
  const inputId = useId();
  const erroId = useId();
  const [valor, setValor] = useState(publicoAtual ? String(publicoAtual) : "");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const publico = Number(valor);
    if (!Number.isInteger(publico) || publico <= 0) {
      setErro("Informe um número inteiro de pessoas maior que zero.");
      return;
    }
    setErro(null);
    setSalvando(true);
    try {
      await onSalvar(publico);
      toast.success(`Público esperado agora é ${formatarNumero(publico)} pessoas.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Não foi possível salvar o público esperado."));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <form onSubmit={salvar} noValidate className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className={labelClassName}>
        Quantas pessoas você espera?
      </label>
      <div className="flex gap-2">
        <Input
          id={inputId}
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          value={valor}
          onChange={(event) => setValor(event.target.value)}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? erroId : undefined}
          placeholder="Ex.: 300"
          className={cn(inputClassName, "max-w-40")}
        />
        <Button type="submit" disabled={salvando} className={botaoSecundarioClassName}>
          {salvando && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
          Salvar
        </Button>
      </div>
      {erro ? (
        <p id={erroId} className="text-xs font-medium text-red-700 dark:text-red-300">
          {erro}
        </p>
      ) : (
        <p className={hintClassName}>É a base para calcular o preço mínimo do ingresso e sugerir lotes.</p>
      )}
    </form>
  );
}

export function PlanejamentoEtapa({
  eventoId,
  estado,
  onDefinirPublico,
  somenteLeitura,
  onVoltar,
  onContinuar,
}: PlanejamentoEtapaProps) {
  const planejamentoHref = `/meus-eventos/${eventoId}/planejamento`;
  const resumo = estado.status === "pronto" ? estado.resumo : null;
  const temDespesas = (resumo?.despesaTotal ?? 0) > 0;
  const precoMinimo = resumo ? precoMinimoPorPessoa(resumo.despesaTotal, resumo.publicoEsperado) : null;

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="planejamento-etapa-titulo" className={cartaoClassName}>
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-hubee-200 text-hubee-800 dark:bg-hubee-400/15 dark:text-hubee-400"
          >
            <Calculator className="size-4.5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="planejamento-etapa-titulo" className="text-base font-semibold">
                Planejamento financeiro
              </h2>
              <span className="rounded-full bg-hubee-100 px-2 py-0.5 text-[11px] font-semibold text-hubee-750 dark:bg-hubee-400/12 dark:text-hubee-300">
                Opcional
              </span>
            </div>
            <p className={cn("mt-0.5", hintClassName)}>
              Descubra quanto o evento custa e quantos ingressos precisa vender antes de criar os lotes.
            </p>
          </div>
        </div>

        {estado.status === "carregando" && (
          <div aria-hidden="true" className="mt-4 grid gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-lg bg-hubee-neutral-50 dark:bg-white/10" />
            ))}
          </div>
        )}

        {estado.status === "indisponivel" && (
          <p role="alert" className="mt-4 text-sm">
            Não foi possível carregar o planejamento agora. Você pode seguir para os ingressos e planejar depois.
          </p>
        )}

        {resumo && (
          <>
            <dl className="mt-4 grid gap-3 sm:grid-cols-3">
              <Indicador
                rotulo="Despesas planejadas"
                valor={formatarMoeda(resumo.despesaTotal)}
                detalhe={
                  resumo.itensDespesa === 0
                    ? "Nenhuma despesa cadastrada"
                    : `${formatarNumero(resumo.itensDespesa)} ${resumo.itensDespesa === 1 ? "item" : "itens"} no orçamento`
                }
              />
              <Indicador
                rotulo="Público esperado"
                valor={resumo.publicoEsperado ? formatarNumero(resumo.publicoEsperado) : "—"}
                detalhe={resumo.publicoEsperado ? "pessoas" : "Ainda não informado"}
              />
              <Indicador
                rotulo="Ingresso médio mínimo"
                valor={precoMinimo === null ? "—" : formatarMoeda(precoMinimo)}
                detalhe={
                  precoMinimo === null
                    ? "Informe despesas e público para calcular"
                    : `para pagar o evento com ${formatarNumero(resumo.publicoEsperado ?? 0)} pessoas`
                }
              />
            </dl>

            {!somenteLeitura && (
              <div className="mt-4">
                <PublicoEsperadoForm
                  key={resumo.publicoEsperado ?? "vazio"}
                  publicoAtual={resumo.publicoEsperado}
                  onSalvar={onDefinirPublico}
                />
              </div>
            )}
          </>
        )}

        <div className="mt-5 flex flex-col gap-3 rounded-lg border border-hubee-400 bg-[#FFF9E6] p-4 sm:flex-row sm:items-center dark:border-hubee-400/35 dark:bg-hubee-850">
          <ul className="flex min-w-0 flex-1 flex-col gap-1.5">
            {recursos.map(({ icon: Icon, texto }) => (
              <li key={texto} className="flex items-start gap-2 text-xs">
                <Icon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-hubee-700 dark:text-hubee-400" />
                {texto}
              </li>
            ))}
          </ul>
          <Button asChild className={cn(temDespesas ? botaoSecundarioClassName : botaoPrimarioClassName, "shrink-0")}>
            <Link href={planejamentoHref}>
              {temDespesas ? "Abrir planejamento completo" : "Montar orçamento"}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </Button>
        </div>
      </section>

      <div className={acoesEtapaClassName}>
        <Button type="button" onClick={onVoltar} className={cn(botaoTextoClassName, "bg-transparent sm:mr-auto")}>
          Voltar
        </Button>
        <Button type="button" onClick={onContinuar} className={temDespesas ? botaoPrimarioClassName : botaoSecundarioClassName}>
          {temDespesas ? "Continuar para ingressos" : "Pular por agora"}
        </Button>
      </div>
    </div>
  );
}
