import { useCallback, useState } from "react";
import { getAnalisePlanejamento, getPlanningAiErrorMessage } from "@/lib/api/planning-ai";
import type { InsightPlanejamento } from "@/types/planejamento";

export type EstadoAnalise =
  | { status: "inicial" }
  | { status: "carregando" }
  | { status: "erro"; mensagem: string }
  | { status: "pronto"; insights: InsightPlanejamento[]; generatedAt: string; assinatura: string };

export function useAnalisePlanejamento(eventoId: string) {
  const [estado, setEstado] = useState<EstadoAnalise>({ status: "inicial" });

  const analisar = useCallback(
    async (assinatura: string) => {
      setEstado({ status: "carregando" });
      try {
        const analise = await getAnalisePlanejamento(eventoId);
        setEstado({ status: "pronto", insights: analise.insights, generatedAt: analise.generatedAt, assinatura });
      } catch (error) {
        setEstado({ status: "erro", mensagem: getPlanningAiErrorMessage(error, "analise") });
      }
    },
    [eventoId],
  );

  return { estado, analisar };
}
