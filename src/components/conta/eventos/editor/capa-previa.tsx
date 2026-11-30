"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { CAPA_PROPORCAO, type FocoCapa } from "./evento-editor.data";

export type DispositivoPrevia = "computador" | "celular";

export const LARGURA_DISPOSITIVO: Record<DispositivoPrevia, number> = {
  computador: 1280,
  celular: 390,
};

function useTamanho(ref: RefObject<HTMLElement | null>) {
  const [tamanho, setTamanho] = useState({ largura: 0, altura: 0 });

  useEffect(() => {
    const elemento = ref.current;
    if (!elemento) return;
    const observador = new ResizeObserver(() => {
      setTamanho({ largura: elemento.offsetWidth, altura: elemento.offsetHeight });
    });
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [ref]);

  return tamanho;
}

export function MolduraPrevia({ dispositivo, children }: { dispositivo: DispositivoPrevia; children: ReactNode }) {
  const externoRef = useRef<HTMLDivElement>(null);
  const internoRef = useRef<HTMLDivElement>(null);
  const externo = useTamanho(externoRef);
  const interno = useTamanho(internoRef);
  const larguraTela = LARGURA_DISPOSITIVO[dispositivo];
  const escala = externo.largura > 0 ? Math.min(1, externo.largura / larguraTela) : 0;

  return (
    <div ref={externoRef} className="w-full">
      <div
        className="relative mx-auto overflow-hidden rounded-lg"
        style={{ width: larguraTela * escala, height: interno.altura * escala }}
      >
        <div
          ref={internoRef}
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: larguraTela, transform: `scale(${escala})`, visibility: escala ? undefined : "hidden" }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export function CamadaCapa({ url, foco }: { url: string; foco: FocoCapa }) {
  const ref = useRef<HTMLDivElement>(null);
  const { largura, altura } = useTamanho(ref);
  const larguraCapa = Math.max(largura, altura * CAPA_PROPORCAO);
  const alturaCapa = larguraCapa / CAPA_PROPORCAO;

  return (
    <div ref={ref} aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
      <div
        className="absolute"
        style={{
          width: larguraCapa,
          height: alturaCapa,
          left: (largura - larguraCapa) / 2,
          top: (altura - alturaCapa) / 2,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt=""
          draggable={false}
          className="size-full object-cover select-none"
          style={{ objectPosition: `${foco.x * 100}% ${foco.y * 100}%` }}
        />
      </div>
    </div>
  );
}
