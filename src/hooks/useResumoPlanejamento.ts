import { useCallback, useEffect, useState } from "react";
import { getResumoPlanejamento, updatePublicoEsperado, type ResumoPlanejamento } from "@/lib/api/planning";

export type EstadoResumoPlanejamento =
  | { status: "carregando"; resumo: null }
  | { status: "pronto"; resumo: ResumoPlanejamento }
  | { status: "indisponivel"; resumo: null };

/**
 * Resumo do planejamento (despesas, público esperado e lotes na ordem de venda) para quem não abre a tela
 * completa. `versao` muda quando os lotes mudam fora daqui, para o resumo ser buscado de novo.
 */
export function useResumoPlanejamento(eventoId: string | null, versao = "") {
  const [estado, setEstado] = useState<EstadoResumoPlanejamento>({ status: "carregando", resumo: null });

  useEffect(() => {
    if (!eventoId) return;
    let ativo = true;
    getResumoPlanejamento(eventoId)
      .then((resumo) => {
        if (ativo) setEstado({ status: "pronto", resumo });
      })
      .catch(() => {
        if (ativo) setEstado({ status: "indisponivel", resumo: null });
      });
    return () => {
      ativo = false;
    };
  }, [eventoId, versao]);

  const definirPublicoEsperado = useCallback(
    async (publico: number) => {
      if (!eventoId) return;
      await updatePublicoEsperado(eventoId, publico);
      setEstado((atual) =>
        atual.status === "pronto" ? { ...atual, resumo: { ...atual.resumo, publicoEsperado: publico } } : atual,
      );
    },
    [eventoId],
  );

  return { ...estado, definirPublicoEsperado };
}
