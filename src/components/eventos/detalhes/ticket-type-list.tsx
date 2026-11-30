import { ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/components/home/events/format";
import { MAX_QUANTIDADE_POR_LOTE } from "@/lib/carrinho";
import type { EventDetails, EventTicketType, TicketSaleStatus } from "@/lib/api/events";
import { cn } from "@/lib/utils";
import { BuyTicketButton } from "./buy-ticket-button";
import { loteVigente, nomeDaCategoria } from "./lote-vigente";
import { buyLabel, modalityNote, SALE_STATUS_LABEL, upcomingNote } from "./ticket-copy";
import { sectionCardClassName } from "./section-card";
import { TicketInfoHint } from "./ticket-info-hint";

/** Dados do evento que acompanham o lote até o carrinho. */
type EventoDoLote = Pick<EventDetails, "id" | "title" | "category" | "organizer">;

interface TicketTypeListProps {
  ticketTypes: EventTicketType[];
  event: EventoDoLote;
  /** Lote destacado com borda amarela (no protótipo, o último/VIP). */
  highlightedId?: string;
}

/** Cards de lotes com preço, status de venda e botão de compra (só no lote à venda). */
export function TicketTypeList({ ticketTypes, event, highlightedId }: TicketTypeListProps) {
  if (ticketTypes.length === 0) {
    return (
      <p className="text-sm text-hubee-neutral-300 dark:text-hubee-100">
        Os ingressos deste evento ainda não estão à venda.
      </p>
    );
  }

  const vigente = loteVigente(ticketTypes);

  if (vigente.situacao === "encerrado") {
    return (
      <p className="rounded-lg border border-dashed border-hubee-neutral-200 px-4 py-6 text-sm text-hubee-neutral-300 dark:border-white/20 dark:text-hubee-100">
        As vendas de ingressos deste evento foram encerradas.
      </p>
    );
  }

  return (
    <div>
      {vigente.nome && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold text-hubee-800 dark:text-hubee-50">{vigente.nome}</h3>
          <span
            className={cn(
              "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
              vigente.situacao === "vendendo"
                ? "bg-[#dcfae5] text-[#04250e] dark:bg-[#4fc98a]/12 dark:text-[#7fdcab]"
                : "bg-hubee-100 text-hubee-750 dark:bg-hubee-400/12 dark:text-hubee-300",
            )}
          >
            {vigente.situacao === "vendendo" ? "Lote atual" : "Abre em breve"}
          </span>
        </div>
      )}
      <ul className="grid gap-3 md:grid-cols-3 md:gap-4">
        {vigente.categorias.map((ticket) => (
          <li key={ticket.id}>
            <TicketTypeCard
              ticket={ticket}
              event={event}
              highlighted={ticket.id === highlightedId}
            />
          </li>
        ))}
      </ul>

      <p className="mt-4 flex items-center gap-1.5 text-[11px] text-hubee-neutral-300 dark:text-hubee-100">
        <ShieldCheck aria-hidden="true" className="size-3.5 shrink-0" />
        Compra segura pela Hubee. Ingresso digital enviado por e-mail.
      </p>
    </div>
  );
}

function TicketTypeCard({
  ticket,
  event,
  highlighted,
}: {
  ticket: EventTicketType;
  event: EventoDoLote;
  highlighted: boolean;
}) {
  const { saleStatus } = ticket;
  const onSale = saleStatus === "on-sale";
  const unavailable = saleStatus === "sold-out" || saleStatus === "closed";
  const headingId = `lote-${ticket.id}`;
  const note = modalityNote(ticket.modality, ticket.description);
  const waiting = upcomingNote(ticket);
  const label = buyLabel(ticket.price);

  return (
    <article
      aria-labelledby={headingId}
      className={cn(
        sectionCardClassName,
        "flex h-full flex-col p-4 md:p-5",
        highlighted && onSale && "border-hubee-400 dark:border-hubee-50/15",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1">
          <h3 id={headingId} className="font-sans text-sm font-semibold text-hubee-800 dark:text-hubee-50">
            {nomeDaCategoria(ticket)}
          </h3>
          {note && <TicketInfoHint batch={ticket.batch} title={note.title} text={note.text} />}
        </div>
        <TicketStatus status={saleStatus} />
      </div>

      <p className="mt-4 text-2xl font-bold text-hubee-800 dark:text-hubee-50">
        {unavailable ? (
          <>
            <span className="sr-only">Preço: </span>
            <s className="text-hubee-neutral-200 decoration-2 dark:text-hubee-neutral-200">{formatPrice(ticket.price)}</s>
          </>
        ) : (
          formatPrice(ticket.price)
        )}
      </p>

      {waiting && <p className="mt-2 text-xs font-medium text-hubee-750 dark:text-hubee-100">{waiting}</p>}

      {!onSale ? (
        <Button
          type="button"
          disabled
          className="mt-5 h-10 w-full bg-cinzaclaro text-sm font-semibold text-hubee-neutral-300 focus-visible:ring-hubee-400 disabled:opacity-100 dark:bg-hubee-50/10 dark:text-hubee-neutral-200"
        >
          {saleStatus === "upcoming" ? "Em breve" : label}
          <span className="sr-only"> {ticket.batch} ({SALE_STATUS_LABEL[saleStatus].toLowerCase()})</span>
        </Button>
      ) : (
        <BuyTicketButton
          batch={ticket.batch}
          label={label}
          lote={{
            ticketTypeId: ticket.id,
            eventId: event.id,
            title: event.title,
            organization: event.organizer?.name ?? "",
            batchLabel: ticket.batch,
            category: event.category,
            unitPrice: ticket.price,
            // Teto = saldo real do lote (`available`), limitado no carrinho ao máximo por
            // lote do pedido. A palavra final continua sendo do `POST /orders`, que confere o
            // estoque travando o lote (o saldo pode mudar entre a página e a compra).
            maxQuantity: ticket.available ?? MAX_QUANTIDADE_POR_LOTE,
          }}
        />
      )}
    </article>
  );
}

const STATUS_CLASS: Record<TicketSaleStatus, string> = {
  "on-sale": "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  upcoming: "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200",
  closed: "bg-hubee-neutral-50 text-hubee-neutral-300 dark:bg-hubee-850 dark:text-hubee-neutral-200",
  "sold-out": "bg-hubee-neutral-50 text-hubee-neutral-300 dark:bg-hubee-850 dark:text-hubee-neutral-200",
};

function TicketStatus({ status }: { status: TicketSaleStatus }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium", STATUS_CLASS[status])}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {SALE_STATUS_LABEL[status]}
    </span>
  );
}
