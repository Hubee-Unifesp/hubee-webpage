"use client";

import { useCallback, useEffect, useState } from "react";
import {
  createCategoria,
  createLoteDoEvento,
  deleteLote,
  deleteLoteDoEvento,
  encerrarLoteDoEvento,
  getLotesDoEvento,
  setModoLotes,
  updateCategoria,
  updateLoteDoEvento,
} from "@/lib/api/ticket-types";
import type { CategoriaPayload, LoteEvento, LoteEventoPayload, LoteIngresso, ModoLotes } from "@/types/lote-ingresso";

type Estado =
  | { status: "carregando" }
  | { status: "erro" }
  | { status: "pronto"; modo: ModoLotes; lotes: LoteEvento[] };

export function useLotesEvento(
  eventoId: string,
  onCategoriasChange?: (categorias: LoteIngresso[]) => void,
  versao = "",
) {
  const [estado, setEstado] = useState<Estado>({ status: "carregando" });
  const [tentativa, setTentativa] = useState(0);

  const recarregar = useCallback(async () => {
    const dados = await getLotesDoEvento(eventoId);
    setEstado({ status: "pronto", ...dados });
    onCategoriasChange?.(dados.lotes.flatMap((lote) => lote.categorias));
  }, [eventoId, onCategoriasChange]);

  useEffect(() => {
    let ativo = true;
    getLotesDoEvento(eventoId)
      .then((dados) => ativo && setEstado({ status: "pronto", ...dados }))
      .catch(() => ativo && setEstado({ status: "erro" }));
    return () => {
      ativo = false;
    };
  }, [eventoId, tentativa, versao]);

  const tentarDeNovo = useCallback(() => {
    setEstado({ status: "carregando" });
    setTentativa((valor) => valor + 1);
  }, []);

  const mudarModo = useCallback(
    async (modo: ModoLotes) => {
      await setModoLotes(eventoId, modo);
      await recarregar();
    },
    [eventoId, recarregar],
  );

  const criarLote = useCallback(
    async (payload: LoteEventoPayload) => {
      const lote = await createLoteDoEvento(eventoId, payload);
      await recarregar();
      return lote;
    },
    [eventoId, recarregar],
  );

  const editarLote = useCallback(
    async (loteId: string, payload: LoteEventoPayload) => {
      await updateLoteDoEvento(eventoId, loteId, payload);
      await recarregar();
    },
    [eventoId, recarregar],
  );

  const encerrarLote = useCallback(
    async (loteId: string) => {
      await encerrarLoteDoEvento(eventoId, loteId);
      await recarregar();
    },
    [eventoId, recarregar],
  );

  const excluirLote = useCallback(
    async (loteId: string) => {
      await deleteLoteDoEvento(eventoId, loteId);
      await recarregar();
    },
    [eventoId, recarregar],
  );

  const criarCategoria = useCallback(
    async (payload: CategoriaPayload) => {
      await createCategoria(eventoId, payload);
      await recarregar();
    },
    [eventoId, recarregar],
  );

  const editarCategoria = useCallback(
    async (categoriaId: string, payload: Omit<CategoriaPayload, "batchId">) => {
      await updateCategoria(eventoId, categoriaId, payload);
      await recarregar();
    },
    [eventoId, recarregar],
  );

  const excluirCategoria = useCallback(
    async (categoriaId: string) => {
      await deleteLote(eventoId, categoriaId);
      await recarregar();
    },
    [eventoId, recarregar],
  );

  return {
    estado,
    tentarDeNovo,
    mudarModo,
    criarLote,
    editarLote,
    encerrarLote,
    excluirLote,
    criarCategoria,
    editarCategoria,
    excluirCategoria,
  };
}
