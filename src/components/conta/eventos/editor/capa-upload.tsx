"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ImageUp, Monitor, Move, Smartphone, Trash2 } from "lucide-react";
import { EventHero } from "@/components/eventos/detalhes/event-hero";
import { EventCard } from "@/components/home/events/event-card";
import { EventPoster } from "@/components/home/events/event-poster";
import { Button } from "@/components/ui/button";
import type { EventSummary } from "@/lib/api/events";
import { cn } from "@/lib/utils";
import { botaoTextoClassName, hintClassName } from "./estilos";
import { carregarImagem, gerarCapa } from "./capa-processamento";
import { CamadaCapa, MolduraPrevia, type DispositivoPrevia } from "./capa-previa";
import {
  calcularRecorteCapa,
  CAPA_PROPORCAO,
  limitarFoco,
  validarCapa,
  type FocoCapa,
  type PreviaCapa,
} from "./evento-editor.data";

interface CapaUploadProps {
  photoUrl: string | null;
  arquivo: File | null;
  onChange: (arquivo: File | null) => void;
  previa: PreviaCapa;
  disabled?: boolean;
}

interface FonteCapa {
  imagem: HTMLImageElement;
  url: string;
  nome: string;
}

interface Arraste {
  ponteiroId: number;
  inicioX: number;
  inicioY: number;
  foco: FocoCapa;
}

const FOCO_CENTRAL: FocoCapa = { x: 0.5, y: 0.5 };
const PASSO_TECLADO = 0.05;

const DISPOSITIVOS: { id: DispositivoPrevia; label: string; icone: typeof Monitor }[] = [
  { id: "computador", label: "Computador", icone: Monitor },
  { id: "celular", label: "Celular", icone: Smartphone },
];

export function CapaUpload({ photoUrl, arquivo, onChange, previa, disabled }: CapaUploadProps) {
  const inputId = useId();
  const erroId = useId();
  const dicaId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const fonteRef = useRef<FonteCapa | null>(null);
  const arrasteRef = useRef<Arraste | null>(null);
  const geracaoRef = useRef(0);
  const [fonte, setFonte] = useState<FonteCapa | null>(null);
  const [foco, setFoco] = useState<FocoCapa>(FOCO_CENTRAL);
  const [dispositivo, setDispositivo] = useState<DispositivoPrevia>("computador");
  const [erro, setErro] = useState<string | null>(null);
  const [processando, setProcessando] = useState(false);

  useEffect(
    () => () => {
      if (fonteRef.current) URL.revokeObjectURL(fonteRef.current.url);
    },
    [],
  );

  function trocarFonte(nova: FonteCapa | null) {
    if (fonteRef.current) URL.revokeObjectURL(fonteRef.current.url);
    fonteRef.current = nova;
    setFonte(nova);
  }

  function limparInput() {
    if (inputRef.current) inputRef.current.value = "";
  }

  async function aplicarEnquadramento(origem: FonteCapa, novoFoco: FocoCapa) {
    const geracao = ++geracaoRef.current;
    setProcessando(true);
    const gerado = await gerarCapa(origem.imagem, novoFoco, origem.nome);
    if (geracao !== geracaoRef.current) return;
    setProcessando(false);
    if (!gerado) {
      setErro("Não foi possível preparar a imagem. Tente outro arquivo.");
      return;
    }
    setErro(null);
    onChange(gerado);
  }

  async function escolher(escolhido: File | undefined) {
    if (!escolhido) return;
    const mensagem = validarCapa(escolhido);
    if (mensagem) {
      setErro(mensagem);
      limparInput();
      return;
    }

    const url = URL.createObjectURL(escolhido);
    setProcessando(true);
    const imagem = await carregarImagem(url);
    if (!imagem) {
      URL.revokeObjectURL(url);
      setProcessando(false);
      setErro("Não conseguimos abrir essa imagem neste navegador. Tente um arquivo JPG, PNG ou WebP.");
      limparInput();
      return;
    }

    const nova = { imagem, url, nome: escolhido.name };
    trocarFonte(nova);
    setFoco(FOCO_CENTRAL);
    await aplicarEnquadramento(nova, FOCO_CENTRAL);
  }

  function desfazer() {
    geracaoRef.current++;
    setProcessando(false);
    setErro(null);
    trocarFonte(null);
    setFoco(FOCO_CENTRAL);
    onChange(null);
    limparInput();
  }

  const fonteAtiva = arquivo ? fonte : null;
  const ajustavel = Boolean(fonteAtiva) && !disabled;
  const bloqueado = disabled || processando;
  const camada = fonteAtiva ? <CamadaCapa url={fonteAtiva.url} foco={foco} /> : undefined;
  const resumo: EventSummary = {
    id: "previa",
    title: previa.title,
    category: previa.category,
    organizerName: previa.organizerName,
    venueName: previa.venueName,
    startDate: previa.startDate,
    endDate: previa.endDate,
    price: previa.price,
    capacity: null,
    ticketsSold: null,
    photoUrl,
  };

  function iniciarArraste(event: PointerEvent<HTMLDivElement>) {
    if (!ajustavel) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    arrasteRef.current = { ponteiroId: event.pointerId, inicioX: event.clientX, inicioY: event.clientY, foco };
  }

  function arrastar(event: PointerEvent<HTMLDivElement>) {
    const arraste = arrasteRef.current;
    if (!arraste || arraste.ponteiroId !== event.pointerId || !fonteAtiva) return;
    const { naturalWidth, naturalHeight } = fonteAtiva.imagem;
    const { width, height } = event.currentTarget.getBoundingClientRect();
    const recorte = calcularRecorteCapa(naturalWidth, naturalHeight, arraste.foco);
    const escala = Math.max(width, height * CAPA_PROPORCAO) / recorte.largura;
    const sobraX = (naturalWidth - recorte.largura) * escala;
    const sobraY = (naturalHeight - recorte.altura) * escala;
    setFoco({
      x: sobraX > 0 ? limitarFoco(arraste.foco.x - (event.clientX - arraste.inicioX) / sobraX) : arraste.foco.x,
      y: sobraY > 0 ? limitarFoco(arraste.foco.y - (event.clientY - arraste.inicioY) / sobraY) : arraste.foco.y,
    });
  }

  function finalizarArraste(event: PointerEvent<HTMLDivElement>) {
    const arraste = arrasteRef.current;
    if (!arraste || arraste.ponteiroId !== event.pointerId) return;
    arrasteRef.current = null;
    if (fonteAtiva && (foco.x !== arraste.foco.x || foco.y !== arraste.foco.y)) {
      void aplicarEnquadramento(fonteAtiva, foco);
    }
  }

  function ajustarComTeclado(event: KeyboardEvent<HTMLDivElement>) {
    if (!ajustavel || !fonteAtiva) return;
    const deslocamentos: Record<string, [number, number]> = {
      ArrowLeft: [-PASSO_TECLADO, 0],
      ArrowRight: [PASSO_TECLADO, 0],
      ArrowUp: [0, -PASSO_TECLADO],
      ArrowDown: [0, PASSO_TECLADO],
    };
    const deslocamento = deslocamentos[event.key];
    if (!deslocamento) return;
    event.preventDefault();
    const novoFoco = { x: limitarFoco(foco.x + deslocamento[0]), y: limitarFoco(foco.y + deslocamento[1]) };
    setFoco(novoFoco);
    void aplicarEnquadramento(fonteAtiva, novoFoco);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={inputId}
          className={cn(
            "flex flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-5 text-center has-focus-visible:ring-3 has-focus-visible:ring-hubee-500/40",
            erro ? "border-red-600 dark:border-red-400" : "border-hubee-400 dark:border-hubee-50/15",
            bloqueado ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-hubee-100 dark:hover:bg-hubee-50/10",
          )}
        >
          <ImageUp aria-hidden="true" className="size-6" />
          <span className="text-sm font-semibold break-all">
            {processando
              ? "Preparando imagem..."
              : (fonteAtiva?.nome ?? (photoUrl ? "Trocar imagem" : "Escolher imagem"))}
          </span>
          <span className={hintClassName}>
            Qualquer imagem até 20MB. Ajustamos o tamanho e o formato automaticamente.
          </span>
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="image/*"
            disabled={bloqueado}
            aria-invalid={erro ? true : undefined}
            aria-describedby={erro ? erroId : undefined}
            onChange={(event) => void escolher(event.target.files?.[0])}
            className="sr-only"
          />
        </label>
        {erro && (
          <p id={erroId} role="alert" className="text-xs text-red-700 dark:text-red-300">
            {erro}
          </p>
        )}
        {arquivo && !disabled && (
          <Button type="button" onClick={desfazer} className={cn(botaoTextoClassName, "self-start bg-transparent")}>
            <Trash2 aria-hidden="true" className="size-4" />
            {photoUrl ? "Manter imagem atual" : "Remover imagem"}
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold">Como fica na página do evento</p>
          <div role="radiogroup" aria-label="Tamanho da tela" className="inline-flex rounded-lg bg-hubee-100 p-0.5 dark:bg-hubee-850">
            {DISPOSITIVOS.map(({ id, label, icone: Icone }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={dispositivo === id}
                onClick={() => setDispositivo(id)}
                className={cn(
                  "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-semibold outline-none focus-visible:ring-3 focus-visible:ring-hubee-500/40",
                  dispositivo === id
                    ? "bg-white text-hubee-800 shadow-sm dark:bg-hubee-700 dark:text-hubee-50"
                    : "text-hubee-neutral-300 hover:text-hubee-800 dark:text-hubee-200 dark:hover:text-hubee-50",
                )}
              >
                <Icone aria-hidden="true" className="size-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        <div
          role={ajustavel ? "group" : undefined}
          tabIndex={ajustavel ? 0 : undefined}
          aria-label={ajustavel ? "Prévia da capa. Use as setas do teclado para ajustar o enquadramento." : undefined}
          aria-describedby={ajustavel ? dicaId : undefined}
          onPointerDown={iniciarArraste}
          onPointerMove={arrastar}
          onPointerUp={finalizarArraste}
          onPointerCancel={finalizarArraste}
          onKeyDown={ajustarComTeclado}
          className={cn(
            "rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-hubee-500/40",
            ajustavel && "cursor-grab touch-none active:cursor-grabbing",
          )}
        >
          <MolduraPrevia dispositivo={dispositivo}>
            <div inert aria-hidden="true" className="pointer-events-none select-none">
              <EventHero
                title={previa.title}
                tagline={previa.tagline}
                category={previa.category}
                ageRating={previa.ageRating}
                startDate={previa.startDate}
                endDate={previa.endDate}
                photoUrl={photoUrl}
                capa={camada}
              />
            </div>
          </MolduraPrevia>
        </div>

        <p className="mt-2 text-xs font-semibold">Como fica nos cards de eventos</p>
        <div inert aria-hidden="true" className="pointer-events-none flex flex-wrap items-start gap-4 select-none">
          <div className="w-72">
            <EventPoster event={resumo} capa={camada} />
          </div>
          <div className="w-64">
            <EventCard event={resumo} capa={camada} />
          </div>
        </div>

        <p id={dicaId} className={cn(hintClassName, "flex items-start gap-1")}>
          {ajustavel ? (
            <>
              <Move aria-hidden="true" className="mt-px size-3 shrink-0" />
              <span>Arraste a imagem para ajustar o enquadramento. Confira também no celular.</span>
            </>
          ) : (
            <span>A prévia usa os dados do formulário.</span>
          )}
        </p>
      </div>
    </div>
  );
}
