"use client";

import { useRef, useState } from "react";
import { CircleHelp } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface TicketInfoHintProps {
  batch: string;
  title: string | null;
  text: string;
}

const CLOSE_DELAY_MS = 120;

/** "?" ao lado do nome do lote: abre no hover do mouse e no toque ou foco, para funcionar também no celular e no teclado. */
export function TicketInfoHint({ batch, title, text }: TicketInfoHintProps) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | null>(null);

  function cancelClose() {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }

  function openOnHover(event: React.PointerEvent) {
    if (event.pointerType !== "mouse") return;
    cancelClose();
    setOpen(true);
  }

  function closeOnLeave(event: React.PointerEvent) {
    if (event.pointerType !== "mouse") return;
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`O que inclui o ${batch}`}
          onPointerEnter={openOnHover}
          onPointerLeave={closeOnLeave}
          className="inline-flex size-5 shrink-0 cursor-help items-center justify-center rounded-full text-hubee-neutral-300 outline-none hover:text-hubee-800 focus-visible:ring-2 focus-visible:ring-hubee-400 data-[state=open]:text-hubee-800 dark:text-hubee-200 dark:hover:text-hubee-50 dark:data-[state=open]:text-hubee-50"
        >
          <CircleHelp aria-hidden="true" className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        onPointerEnter={openOnHover}
        onPointerLeave={closeOnLeave}
        onOpenAutoFocus={(event) => event.preventDefault()}
        className="w-64 gap-1 rounded-lg border border-hubee-400 bg-hubee-50 p-3 text-xs leading-relaxed whitespace-pre-line text-hubee-750 dark:border-hubee-50/15 dark:bg-hubee-850 dark:text-hubee-100"
      >
        {title && <p className="font-semibold text-hubee-800 dark:text-hubee-50">{title}</p>}
        <p>{text}</p>
      </PopoverContent>
    </Popover>
  );
}
