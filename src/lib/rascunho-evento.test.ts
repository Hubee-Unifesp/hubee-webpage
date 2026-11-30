import { describe, expect, it } from "vitest";
import { arquivoDoRascunho, lerRascunhoEvento, type RascunhoEvento } from "./rascunho-evento";
import { emptyEventForm } from "./validations/event.schema";

const rascunho: RascunhoEvento = {
  versao: 1,
  base: { ...emptyEventForm },
  valores: { ...emptyEventForm, name: "Calourada ainda incompleta" },
  capa: null,
};

describe("recuperação do preenchimento do evento", () => {
  it("recupera campos mesmo com datas e local ainda vazios", () => {
    expect(lerRascunhoEvento(JSON.stringify(rascunho), emptyEventForm)).toEqual(rascunho);
  });

  it("não sobrescreve uma versão que mudou no servidor", () => {
    expect(lerRascunhoEvento(JSON.stringify(rascunho), { ...emptyEventForm, name: "Nome já atualizado" })).toBeNull();
  });

  it.each([null, "{", "null", JSON.stringify({ ...rascunho, versao: 2 }), JSON.stringify({ ...rascunho, valores: { name: "Incompleto" } })])(
    "ignora conteúdo ausente, corrompido ou incompatível: %s",
    (json) => expect(lerRascunhoEvento(json, emptyEventForm)).toBeNull(),
  );

  it("rejeita URLs de capa que não são a imagem processada", () => {
    expect(lerRascunhoEvento(JSON.stringify({ ...rascunho, capa: { nome: "capa.jpg", dados: "https://example.com/capa.jpg" } }), emptyEventForm)).toBeNull();
  });

  it("reconstitui o arquivo da capa para permitir reenviar após recarregar", async () => {
    const capa = arquivoDoRascunho({ nome: "capa.jpg", dados: "data:image/jpeg;base64,Y2FwYQ==" });
    expect(capa?.name).toBe("capa.jpg");
    expect(capa?.type).toBe("image/jpeg");
    expect(await capa?.text()).toBe("capa");
  });
});
