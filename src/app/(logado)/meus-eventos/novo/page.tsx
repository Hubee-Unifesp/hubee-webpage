import type { Metadata } from "next";
import { EventoEditor } from "@/components/conta/eventos/editor/evento-editor";
import { isFluxoCriacao } from "@/components/conta/eventos/editor/evento-editor.data";

export const metadata: Metadata = {
  title: "Novo evento | Hubee",
  description: "Criação de evento e dos lotes de ingressos da organização na plataforma Hubee.",
};

interface NovoEventoPageProps {
  searchParams: Promise<{ fluxo?: string | string[] }>;
}

export default async function NovoEventoPage({ searchParams }: NovoEventoPageProps) {
  const { fluxo } = await searchParams;
  return <EventoEditor fluxoCriacao={isFluxoCriacao(fluxo) ? fluxo : "planejamento"} />;
}
