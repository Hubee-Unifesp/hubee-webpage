import { describe, expect, it } from "vitest";
import type { EventoEditavel, LocalEvento, LoteEvento } from "@/types/evento-editor";
import {
  CAPA_ENTRADA_MAX_BYTES,
  calcularDimensoesSaidaCapa,
  calcularRecorteCapa,
  canEditEvent,
  DESTINOS,
  etapaAposCriar,
  getPendenciasPublicacao,
  getResumoCapacidade,
  isFluxoCriacao,
  montarPreviaCapa,
  precoLoteAtual,
  podePublicar,
  validarCapa,
} from "./evento-editor.data";

function lote(overrides: Partial<LoteEvento>): LoteEvento {
  return {
    id: "1",
    batch: "Lote",
    modality: "inteira",
    description: null,
    price: 100,
    quantity: 100,
    available: 100,
    salesStartDate: null,
    salesEndDate: null,
    ...overrides,
  };
}

const rascunho: EventoEditavel = {
  id: "evento-1",
  organizerId: "org-1",
  status: "draft",
  name: "Hubee Tech Summit",
  description: null,
  category: "palestras",
  edition: null,
  ageRating: "L",
  photoUrl: null,
  startDate: "2027-03-20T12:00:00.000Z",
  endDate: "2027-03-20T21:00:00.000Z",
  salesStartDate: null,
  venueId: "local-1",
  lotes: [],
};
const centro: LocalEvento = { id: "local-1", nome: "Centro de Convenções Hubee", capacidade: 2000 };

describe("canEditEvent", () => {
  it("libera Administradores e Membros e bloqueia Leitura", () => {
    expect(canEditEvent("administrador", "draft")).toBe(true);
    expect(canEditEvent("membro", "published")).toBe(true);
    expect(canEditEvent("membro")).toBe(true);
    expect(canEditEvent("leitura", "draft")).toBe(false);
  });

  it("bloqueia a edição de evento cancelado para todos os papéis", () => {
    expect(canEditEvent("administrador", "cancelled")).toBe(false);
    expect(canEditEvent("membro", "cancelled")).toBe(false);
  });
});

describe("validarCapa", () => {
  it("aceita qualquer formato de imagem de até 20MB", () => {
    expect(validarCapa({ type: "image/jpeg", size: CAPA_ENTRADA_MAX_BYTES })).toBeNull();
    expect(validarCapa({ type: "image/webp", size: 1000 })).toBeNull();
    expect(validarCapa({ type: "image/heic", size: 1000 })).toBeNull();
    expect(validarCapa({ type: "", size: 1000 })).toBeNull();
  });

  it("recusa arquivos que não são imagem e maiores que 20MB", () => {
    expect(validarCapa({ type: "application/pdf", size: 1000 })).toBe(
      "Formato inválido. Escolha um arquivo de imagem.",
    );
    expect(validarCapa({ type: "image/png", size: CAPA_ENTRADA_MAX_BYTES + 1 })).toBe(
      "A imagem deve ter no máximo 20MB.",
    );
  });
});

describe("calcularRecorteCapa", () => {
  it("mantém a imagem inteira quando já é 16:9", () => {
    expect(calcularRecorteCapa(1600, 900, { x: 0.5, y: 0.5 })).toEqual({ sx: 0, sy: 0, largura: 1600, altura: 900 });
  });

  it("recorta as laterais de imagens largas conforme o foco horizontal", () => {
    expect(calcularRecorteCapa(2000, 900, { x: 0.5, y: 0.5 })).toEqual({ sx: 200, sy: 0, largura: 1600, altura: 900 });
    expect(calcularRecorteCapa(2000, 900, { x: 0, y: 0.5 }).sx).toBe(0);
    expect(calcularRecorteCapa(2000, 900, { x: 1, y: 0.5 }).sx).toBe(400);
  });

  it("recorta topo e base de imagens altas conforme o foco vertical", () => {
    expect(calcularRecorteCapa(1600, 1600, { x: 0.5, y: 0 })).toEqual({ sx: 0, sy: 0, largura: 1600, altura: 900 });
    expect(calcularRecorteCapa(1600, 1600, { x: 0.5, y: 1 }).sy).toBe(700);
    expect(calcularRecorteCapa(1600, 1600, { x: 0.5, y: 2 }).sy).toBe(700);
  });
});

describe("calcularDimensoesSaidaCapa", () => {
  it("limita a largura a 1920px mantendo 16:9", () => {
    expect(calcularDimensoesSaidaCapa(4000)).toEqual({ largura: 1920, altura: 1080 });
    expect(calcularDimensoesSaidaCapa(800)).toEqual({ largura: 800, altura: 450 });
  });
});

describe("montarPreviaCapa", () => {
  const agora = new Date("2027-01-01T12:00:00.000Z");

  it("usa os dados do formulário", () => {
    const previa = montarPreviaCapa(
      {
        name: " Hubee Fest ",
        edition: "3ª edição",
        category: "shows",
        ageRating: "16",
        startDate: "2027-03-20T09:00",
        endDate: "2027-03-20T23:00",
        venueName: "Arena Hubee",
        organizerName: "Hubee Produções",
        lotes: [
          lote({ id: "a", price: 60, available: 0 }),
          lote({ id: "b", price: 120, salesStartDate: "2027-02-01T00:00:00.000Z" }),
        ],
      },
      agora,
    );
    expect(previa).toMatchObject({
      title: "Hubee Fest",
      tagline: "3ª edição",
      category: "shows",
      ageRating: "16",
      venueName: "Arena Hubee",
      organizerName: "Hubee Produções",
      price: 120,
    });
    expect(previa.startDate).toBe(new Date("2027-03-20T09:00").toISOString());
    expect(previa.endDate).toBe(new Date("2027-03-20T23:00").toISOString());
  });

  it("usa valores padrão quando faltam dados", () => {
    expect(montarPreviaCapa({ name: "", edition: "", category: "", ageRating: "", startDate: "" }, agora)).toEqual({
      title: "Nome do evento",
      tagline: null,
      category: "outros",
      ageRating: null,
      startDate: agora.toISOString(),
      endDate: agora.toISOString(),
      venueName: "Local do evento",
      organizerName: "Sua organização",
      price: null,
    });
  });
});

describe("precoLoteAtual", () => {
  const agora = new Date("2027-01-15T12:00:00.000Z");

  it("mostra o primeiro lote da fila enquanto ele não esgota nem expira", () => {
    const lotes = [
      lote({ id: "2", price: 150, salesStartDate: "2027-02-01T00:00:00.000Z" }),
      lote({ id: "1", price: 100, salesStartDate: "2027-01-01T00:00:00.000Z" }),
    ];
    expect(precoLoteAtual(lotes, agora)).toBe(100);
  });

  it("passa para o próximo lote quando o anterior esgota ou expira", () => {
    const esgotado = lote({ id: "1", price: 100, available: 0, salesStartDate: "2027-01-01T00:00:00.000Z" });
    const expirado = lote({ id: "1", price: 100, salesEndDate: "2027-01-10T00:00:00.000Z" });
    const proximo = lote({ id: "2", price: 150, salesStartDate: "2027-02-01T00:00:00.000Z" });
    expect(precoLoteAtual([esgotado, proximo], agora)).toBe(150);
    expect(precoLoteAtual([expirado, proximo], agora)).toBe(150);
  });

  it("não pula para um lote mais barato que ainda está na fila", () => {
    const lotes = [
      lote({ id: "1", price: 200, salesStartDate: "2027-01-01T00:00:00.000Z" }),
      lote({ id: "2", price: 80, salesStartDate: "2027-02-01T00:00:00.000Z" }),
    ];
    expect(precoLoteAtual(lotes, agora)).toBe(200);
  });

  it("considera cada modalidade como uma fila e mostra o menor preço atual", () => {
    const lotes = [
      lote({ id: "1", price: 100, modality: "inteira" }),
      lote({ id: "2", price: 50, modality: "meia" }),
    ];
    expect(precoLoteAtual(lotes, agora)).toBe(50);
  });

  it("usa o lote mais barato quando todos esgotaram ou expiraram, como a API", () => {
    const lotes = [
      lote({ id: "1", price: 90, available: 0 }),
      lote({ id: "2", price: 30, salesEndDate: "2027-01-01T00:00:00.000Z" }),
    ];
    expect(precoLoteAtual(lotes, agora)).toBe(30);
  });

  it("retorna null sem lotes", () => {
    expect(precoLoteAtual([], agora)).toBeNull();
  });
});

describe("getResumoCapacidade", () => {
  it("mostra os lugares livres quando os lotes cabem", () => {
    expect(getResumoCapacidade([lote({ quantity: 300 }), lote({ quantity: 900 })], 2000)).toEqual({
      total: 1200,
      capacidade: 2000,
      livres: 800,
      excedente: 0,
      percentual: 60,
    });
  });

  it("mostra o excedente quando os lotes passam da capacidade", () => {
    expect(getResumoCapacidade([lote({ quantity: 2100 })], 2000)).toMatchObject({
      livres: 0,
      excedente: 100,
      percentual: 100,
    });
  });
});

describe("getPendenciasPublicacao", () => {
  it("bloqueia a publicação sem lote", () => {
    const pendencias = getPendenciasPublicacao(rascunho, centro);
    expect(pendencias.find((item) => item.id === "lotes")?.estado).toBe("pendente");
    expect(podePublicar(pendencias)).toBe(false);
  });

  it("libera com um lote e só recomenda a capa", () => {
    const pendencias = getPendenciasPublicacao({ ...rascunho, lotes: [lote({})] }, centro);
    expect(pendencias.map((item) => item.estado)).toEqual(["ok", "ok", "ok", "recomendado"]);
    expect(podePublicar(pendencias)).toBe(true);
  });

  it("bloqueia a publicação quando os lotes passam da capacidade", () => {
    const pendencias = getPendenciasPublicacao(
      { ...rascunho, photoUrl: "https://exemplo.com/capa.png", lotes: [lote({ quantity: 2100 })] },
      centro,
    );
    expect(pendencias.find((item) => item.id === "capacidade")?.estado).toBe("pendente");
    expect(podePublicar(pendencias)).toBe(false);
  });
});

describe("fluxo de criação", () => {
  it("aceita só os fluxos de planejamento e venda", () => {
    expect(isFluxoCriacao("planejamento")).toBe(true);
    expect(isFluxoCriacao("venda")).toBe(true);
    expect(isFluxoCriacao("outro")).toBe(false);
    expect(isFluxoCriacao(["venda"])).toBe(false);
  });

  it("segue para o planejamento ou direto para os ingressos depois de criar", () => {
    expect(etapaAposCriar("planejamento")).toBe("planejamento");
    expect(etapaAposCriar("venda")).toBe("lotes");
  });

  it("nomeia as duas saídas pelo destino de cada uma", () => {
    expect(DESTINOS.planejamento.rotulo).toBe("Planejar orçamento");
    expect(DESTINOS.venda.rotulo).toBe("Ir para os ingressos");
  });
});
