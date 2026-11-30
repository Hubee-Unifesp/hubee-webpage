import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LoteSugerido } from "@/lib/lotes-sugeridos";
import type { EstadoResumoPlanejamento } from "@/hooks/useResumoPlanejamento";
import type { EventoEditavel } from "@/types/evento-editor";
import type { LoteIngresso, LotePayload } from "@/types/lote-ingresso";
import { contextoDatasLote } from "../lotes/lote-datas";
import { LotesIngressosPanel, versaoDosLotes } from "../lotes/lotes-ingressos-panel";
import { LotesSugeridos } from "../lotes/lotes-sugeridos";
import { CoberturaLotes } from "../planejamento/cobertura-lotes";
import { acoesEtapaClassName, botaoPrimarioClassName, botaoTextoClassName } from "./estilos";

interface IngressosEventoProps {
  evento: EventoEditavel;
  somenteLeitura: boolean;
  onCriarLote: (payload: LotePayload) => Promise<void>;
  onLotesChange: (lotes: LoteIngresso[]) => void;
  /** Lotes sugeridos pelo assistente ainda não criados nem descartados. */
  lotesSugeridos?: readonly LoteSugerido[];
  onResolverLoteSugerido?: (sugestao: LoteSugerido) => void;
  resumoPlanejamento: EstadoResumoPlanejamento;
  onVoltar: () => void;
  onContinuar: () => void;
}

export function IngressosEvento({
  evento,
  somenteLeitura,
  onCriarLote,
  onLotesChange,
  lotesSugeridos = [],
  onResolverLoteSugerido,
  resumoPlanejamento,
  onVoltar,
  onContinuar,
}: IngressosEventoProps) {
  const contextoDatas = contextoDatasLote(evento, evento.lotes);
  return (
    <div className="flex flex-col gap-4">
      <CoberturaLotes
        eventoId={evento.id}
        estado={resumoPlanejamento}
        onCriarLote={somenteLeitura ? undefined : onCriarLote}
        contextoDatas={contextoDatas}
      />
      {!somenteLeitura && onResolverLoteSugerido && (
        <LotesSugeridos
          sugestoes={lotesSugeridos}
          onCriar={onCriarLote}
          onResolver={onResolverLoteSugerido}
          contextoDatas={contextoDatas}
        />
      )}
      <LotesIngressosPanel
        eventoId={evento.id}
        versao={versaoDosLotes(evento.lotes)}
        somenteLeitura={somenteLeitura}
        onCategoriasChange={onLotesChange}
      />

      <div className={acoesEtapaClassName}>
        <Button type="button" onClick={onVoltar} className={cn(botaoTextoClassName, "bg-transparent sm:mr-auto")}>
          Voltar
        </Button>
        <Button type="button" onClick={onContinuar} className={botaoPrimarioClassName}>
          Continuar para revisão
        </Button>
      </div>
    </div>
  );
}
