"use client";

import Link from "next/link";
import { ChevronRight, PencilLine, Sparkles, type LucideIcon } from "lucide-react";
import { Modal } from "@/components/modal";

interface OpcaoCriacao {
  href: string;
  titulo: string;
  descricao: string;
  icon: LucideIcon;
}

export const OPCOES_CRIACAO: readonly OpcaoCriacao[] = [
  {
    href: "/meus-eventos/novo/assistente",
    titulo: "Criar com IA",
    descricao: "Conte o evento numa conversa. O assistente faz as perguntas e monta o rascunho para você revisar.",
    icon: Sparkles,
  },
  {
    href: "/meus-eventos/novo",
    titulo: "Preencher manualmente",
    descricao: "Preencha os dados do evento você mesmo e depois escolha entre planejar o orçamento ou ir direto aos ingressos.",
    icon: PencilLine,
  },
];

interface EscolherCriacaoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EscolherCriacaoModal({ open, onOpenChange }: EscolherCriacaoModalProps) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Como você quer criar o evento?"
      description="Nos dois caminhos o evento começa como rascunho e só fica público quando você publicar."
      className="max-w-xl"
    >
      <ul className="flex flex-col gap-3">
        {OPCOES_CRIACAO.map(({ href, titulo, descricao, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="group flex items-center gap-3 rounded-xl border border-hubee-200 bg-white p-4 outline-none transition-colors hover:border-hubee-400 hover:bg-hubee-100 focus-visible:ring-3 focus-visible:ring-hubee-800 dark:border-hubee-50/15 dark:bg-hubee-900 dark:hover:border-hubee-400/50 dark:hover:bg-hubee-50/5 dark:focus-visible:ring-hubee-400"
            >
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-hubee-200 text-hubee-800 dark:bg-hubee-400/15 dark:text-hubee-400"
              >
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-hubee-800 md:text-base dark:text-hubee-50">{titulo}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-hubee-neutral-300 dark:text-hubee-200">
                  {descricao}
                </span>
              </span>
              <ChevronRight
                aria-hidden="true"
                className="size-5 shrink-0 text-hubee-750 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none dark:text-hubee-200"
              />
            </Link>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
