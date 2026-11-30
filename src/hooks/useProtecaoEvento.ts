"use client";

import { useEffect, useMemo, useRef } from "react";

export interface ProtecaoEvento {
  confirmarSaida: () => boolean;
  limpar: () => void;
}

/** Links do header/footer também passam pela proteção, sem alterar a navegação do Next. */
export function useProtecaoEvento(alterado: boolean, chave: string, salvando: boolean): ProtecaoEvento {
  const estado = useRef({ alterado, chave, salvando, liberado: false });

  useEffect(() => {
    estado.current = { alterado, chave, salvando, liberado: false };
  }, [alterado, chave, salvando]);

  const protecao = useMemo<ProtecaoEvento>(() => ({
    limpar() {
      estado.current.liberado = true;
      try { sessionStorage.removeItem(estado.current.chave); } catch { /* Storage indisponível. */ }
    },
    confirmarSaida() {
      if (estado.current.liberado) return true;
      if (estado.current.salvando) return false;
      if (!estado.current.alterado) return true;
      if (!window.confirm("Você tem alterações não salvas. Deseja sair e descartar essas alterações?")) return false;
      protecao.limpar();
      return true;
    },
  }), []);

  useEffect(() => {
    function antesDeSair(event: BeforeUnloadEvent) {
      if (estado.current.liberado || (!estado.current.alterado && !estado.current.salvando)) return;
      event.preventDefault();
      event.returnValue = "";
    }
    function aoClicar(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.download || (link.target && link.target !== "_self")) return;
      const destino = new URL(link.href, window.location.href);
      if (destino.origin === location.origin && destino.pathname === location.pathname && destino.search === location.search) return;
      if (!protecao.confirmarSaida()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }
    window.addEventListener("beforeunload", antesDeSair);
    document.addEventListener("click", aoClicar, true);
    return () => {
      window.removeEventListener("beforeunload", antesDeSair);
      document.removeEventListener("click", aoClicar, true);
    };
  }, [protecao]);

  return protecao;
}
