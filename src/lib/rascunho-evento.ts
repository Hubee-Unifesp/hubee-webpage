import { AGE_RATINGS, EVENT_CATEGORIES, emptyEventForm, type EventFormInputs } from "@/lib/validations/event.schema";

export interface RascunhoEvento {
  versao: 1;
  base: EventFormInputs;
  valores: EventFormInputs;
  capa: { nome: string; dados: string } | null;
}

function valoresValidos(valor: unknown): valor is EventFormInputs {
  if (!valor || typeof valor !== "object") return false;
  const campos = valor as EventFormInputs;
  return Object.keys(emptyEventForm).every((campo) =>
    typeof (valor as Record<string, unknown>)[campo] === "string",
  ) && (campos.category === "" || EVENT_CATEGORIES.some((categoria) => categoria === campos.category)) &&
    (campos.ageRating === "" || AGE_RATINGS.some((idade) => idade === campos.ageRating));
}

/** Não restaura sobre uma versão que já mudou no servidor. Aceita formulários incompletos. */
export function lerRascunhoEvento(json: string | null, base: EventFormInputs): RascunhoEvento | null {
  if (!json) return null;
  try {
    const rascunho = JSON.parse(json) as RascunhoEvento;
    if (rascunho.versao !== 1 || !valoresValidos(rascunho.valores) || !valoresValidos(rascunho.base)) return null;
    if (JSON.stringify(rascunho.base) !== JSON.stringify(base)) return null;
    if (rascunho.capa !== null && (
      typeof rascunho.capa?.nome !== "string" ||
      typeof rascunho.capa?.dados !== "string" ||
      !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(rascunho.capa.dados)
    )) return null;
    return rascunho;
  } catch {
    return null;
  }
}

export function arquivoDoRascunho(capa: RascunhoEvento["capa"]): File | null {
  if (!capa) return null;
  try {
    const bytes = Uint8Array.from(atob(capa.dados.split(",")[1]), (caractere) => caractere.charCodeAt(0));
    return new File([bytes], capa.nome, { type: "image/jpeg" });
  } catch {
    return null;
  }
}
