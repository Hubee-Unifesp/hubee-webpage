"use client";

import { useId, useState } from "react";
import {
  Calculator,
  Check,
  MessageSquareText,
  Sparkles,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { displayFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";

const DESPESAS_EXEMPLO = [
  { item: "Som e iluminação", valor: 3500, ia: false },
  { item: "Segurança", valor: 1800, ia: true },
  { item: "Bar e open", valor: 4200, ia: false },
  { item: "Divulgação", valor: 1300, ia: true },
] as const;

const DESPESA_TOTAL = DESPESAS_EXEMPLO.reduce(
  (soma, despesa) => soma + despesa.valor,
  0,
);

const moeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});
const numero = new Intl.NumberFormat("pt-BR");

function ingressosParaPagar(
  despesaTotal: number,
  preco: number,
): number | null {
  return preco > 0 ? Math.ceil(despesaTotal / preco) : null;
}

const cardClassName = "flex flex-col gap-4 rounded-3xl p-5 md:p-6";

function Rotulo({
  icon: Icon,
  children,
}: {
  icon: typeof Calculator;
  children: string;
}) {
  return (
    <span className="inline-flex items-center gap-2 text-sm font-semibold">
      <span
        aria-hidden="true"
        className="flex size-7 items-center justify-center rounded-full bg-current/10"
      >
        <Icon className="size-4" />
      </span>
      {children}
    </span>
  );
}

function SimuladorEquilibrio() {
  const precoId = useId();
  const publicoId = useId();
  const [preco, setPreco] = useState(40);
  const [publico, setPublico] = useState(400);
  const minimo = ingressosParaPagar(DESPESA_TOTAL, preco) ?? 0;
  const resultado = publico * preco - DESPESA_TOTAL;
  const escala = 800;
  const marco = Math.min(100, (minimo / escala) * 100);
  const preenchido = Math.min(100, (publico / escala) * 100);
  const paga = resultado >= 0;

  return (
    <div
      className={cn(
        cardClassName,
        "bg-hubee-900 text-hubee-50 lg:col-span-2 lg:row-span-2 dark:bg-hubee-850",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Rotulo icon={Calculator}>Ponto de equilíbrio</Rotulo>
        <span className="rounded-full bg-hubee-50/10 px-3 py-1 text-xs font-semibold text-hubee-200">
          Exemplo com {moeda.format(DESPESA_TOTAL)} de despesas
        </span>
      </div>

      <p aria-live="polite" className="flex flex-col">
        <span
          className={cn(
            displayFont.className,
            "text-[clamp(3.25rem,7vw,5.5rem)] leading-[0.85] text-hubee-400 tabular-nums",
          )}
        >
          {numero.format(minimo)}
        </span>
        <span className="mt-2 text-lg font-semibold">
          ingressos pagam o evento
        </span>
        <span
          className={cn(
            "mt-1 text-base",
            paga ? "text-[#7be0a6]" : "text-[#ff9aa9]",
          )}
        >
          {paga
            ? `Com ${numero.format(publico)} pessoas, sobram ${moeda.format(resultado)}.`
            : `Com ${numero.format(publico)} pessoas, faltam ${moeda.format(-resultado)}.`}
        </span>
      </p>

      <div className="mt-auto flex flex-col gap-4 pt-3">
        <div
          aria-hidden="true"
          className="relative mt-6 h-4 rounded-full bg-hubee-50/10"
        >
          <div
            className={cn(
              "h-full rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none",
              paga ? "bg-hubee-400" : "bg-hubee-600",
            )}
            style={{ width: `${preenchido}%` }}
          />
          <span
            className="absolute -top-2 -bottom-2 w-0.5 rounded-full bg-hubee-50"
            style={{ left: `${marco}%` }}
          >
            <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[11px] font-semibold whitespace-nowrap">
              equilíbrio
            </span>
          </span>
        </div>

        <dl className="grid grid-cols-3 gap-3 border-y border-hubee-50/10 py-4">
          {[
            { rotulo: "Receita", valor: moeda.format(publico * preco) },
            { rotulo: "Despesas", valor: moeda.format(DESPESA_TOTAL) },
            {
              rotulo: paga ? "Lucro" : "Prejuízo",
              valor: moeda.format(Math.abs(resultado)),
            },
          ].map(({ rotulo, valor }) => (
            <div key={rotulo} className="flex min-w-0 flex-col gap-0.5">
              <dt className="text-xs font-medium text-hubee-200">{rotulo}</dt>
              <dd className="text-sm font-semibold tabular-nums sm:text-base md:text-xl">
                {valor}
              </dd>
            </div>
          ))}
        </dl>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <label
              htmlFor={precoId}
              className="flex justify-between text-sm font-medium"
            >
              Preço do ingresso{" "}
              <span className="font-semibold tabular-nums">
                {moeda.format(preco)}
              </span>
            </label>
            <input
              id={precoId}
              type="range"
              min={10}
              max={120}
              step={5}
              value={preco}
              onChange={(event) => setPreco(Number(event.target.value))}
              className="w-full cursor-pointer accent-hubee-400"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label
              htmlFor={publicoId}
              className="flex justify-between text-sm font-medium"
            >
              Público esperado{" "}
              <span className="font-semibold tabular-nums">
                {numero.format(publico)} pessoas
              </span>
            </label>
            <input
              id={publicoId}
              type="range"
              min={50}
              max={escala}
              step={10}
              value={publico}
              onChange={(event) => setPublico(Number(event.target.value))}
              className="w-full cursor-pointer accent-hubee-400"
            />
          </div>
        </div>
        <p className="text-sm text-hubee-200">
          Mexa no preço e no público: é assim que você testa o evento antes de
          abrir as vendas.
        </p>
      </div>
    </div>
  );
}

function DemoAssistente() {
  return (
    <div
      className={cn(
        cardClassName,
        "bg-white text-hubee-800 dark:bg-hubee-850 dark:text-hubee-50",
      )}
    >
      <Rotulo icon={MessageSquareText}>Assistente de criação</Rotulo>
      <div aria-hidden="true" className="flex flex-col gap-2 text-sm">
        <p className="max-w-[90%] self-end rounded-2xl rounded-br-sm bg-hubee-800 px-3.5 py-2.5 text-hubee-50 dark:bg-hubee-400 dark:text-hubee-900">
          Calourada da Engenharia, sábado às 22h, umas 400 pessoas, ingresso a
          R$ 40.
        </p>
        <p className="max-w-[90%] rounded-2xl rounded-bl-sm bg-hubee-100 px-3.5 py-2.5 dark:bg-hubee-50/10">
          <span className="flex items-center gap-1.5 font-semibold">
            <Check
              className="size-4 text-[#247b50] dark:text-[#7be0a6]"
              strokeWidth={3}
            />
            Rascunho pronto
          </span>
          Data, local e 3 lotes sugeridos. É só revisar.
        </p>
      </div>
      <p className="mt-auto text-sm">
        Descreva o evento numa conversa e receba o rascunho montado.
      </p>
    </div>
  );
}

function DemoOrcamento() {
  return (
    <div
      className={cn(
        cardClassName,
        "bg-hubee-400 text-hubee-900 dark:bg-hubee-850 dark:text-hubee-50",
      )}
    >
      <Rotulo icon={Wallet}>Orçamento com IA</Rotulo>
      <ul aria-hidden="true" className="flex flex-col text-sm">
        {DESPESAS_EXEMPLO.map(({ item, valor, ia }) => (
          <li
            key={item}
            className="flex items-center justify-between gap-3 border-b border-current/15 py-1.5 last:border-b-0"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <span className="truncate">{item}</span>
              {ia && (
                <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-hubee-900 px-1.5 py-0.5 text-[10px] font-semibold text-hubee-50 dark:bg-hubee-400 dark:text-hubee-900">
                  <Sparkles className="size-2.5" />
                  IA
                </span>
              )}
            </span>
            <span className="font-semibold tabular-nums">
              {moeda.format(valor)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-auto text-sm">
        Despesas sugeridas para o tipo de evento, com fornecedores e cronograma
        de pagamentos.
      </p>
    </div>
  );
}

function DemoVendas() {
  const receita = 8400;
  const percentual = Math.round((receita / DESPESA_TOTAL) * 100);
  return (
    <div
      className={cn(
        cardClassName,
        "bg-hubee-100 text-hubee-800 md:flex-row md:items-center md:gap-10 lg:col-span-3 dark:bg-hubee-850 dark:text-hubee-50",
      )}
    >
      <div className="flex flex-col gap-3 md:w-2/5">
        <Rotulo icon={TrendingUp}>Vendas x planejamento</Rotulo>
        <p className="text-sm">
          Acompanhe, a cada ingresso vendido, quanto das despesas já está pago.
        </p>
      </div>
      <div aria-hidden="true" className="flex flex-1 flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <span className={cn(displayFont.className, "text-3xl tabular-nums")}>
            {percentual}%
          </span>
          <span className="text-sm font-medium">
            {moeda.format(receita)} de {moeda.format(DESPESA_TOTAL)} já entraram
          </span>
        </div>
        <div className="h-3 rounded-full bg-hubee-800/10 dark:bg-hubee-50/10">
          <div
            className="h-full rounded-full bg-hubee-600 dark:bg-hubee-400"
            style={{ width: `${percentual}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export function OrganizerSection() {
  return (
    <section
      id="organizadores"
      aria-labelledby="organizadores-titulo"
      className="flex flex-col gap-8"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-16">
        <div className="flex flex-col gap-3">
          <span className="text-sm font-semibold tracking-wide text-hubee-700 uppercase dark:text-hubee-400">
            Para quem organiza
          </span>
          <h2
            id="organizadores-titulo"
            className={cn(
              displayFont.className,
              "text-[clamp(2rem,4vw,3.5rem)] leading-[0.9] uppercase text-hubee-800 dark:text-hubee-50",
            )}
          >
            Planeje antes de vender
          </h2>
        </div>
        <p className="max-w-md text-base leading-relaxed text-hubee-750 dark:text-hubee-100/85">
          Mais que bilheteria: monte o orçamento, descubra quantos ingressos
          pagam o evento e só então abra as vendas.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SimuladorEquilibrio />
        <DemoAssistente />
        <DemoOrcamento />
        <DemoVendas />
      </div>
    </section>
  );
}
