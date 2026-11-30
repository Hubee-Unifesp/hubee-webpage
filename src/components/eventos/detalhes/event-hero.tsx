import type { ReactNode } from "react";
import Image from "next/image";
import { CalendarDays } from "lucide-react";
import { categoryConfig } from "@/components/home/events/categories.config";
import { HexPattern } from "@/components/home/events/event-media";
import type { EventDetails } from "@/lib/api/events";
import { cn } from "@/lib/utils";
import { countEventDays, formatAgeRating, formatEventDateRange } from "./format";
import { ShareButton } from "./share-button";

export type EventHeroProps = Pick<
  EventDetails,
  "title" | "tagline" | "category" | "ageRating" | "startDate" | "endDate" | "photoUrl"
> & {
  capa?: ReactNode;
};

const heroContainerClassName = "mx-auto w-full max-w-6xl px-4 @min-[40rem]:px-8 @min-[48rem]:px-6";

/** Capa do evento com título, data/hora e badges de categoria e classificação indicativa. */
export function EventHero({ title, tagline, category, ageRating, startDate, endDate, photoUrl, capa }: EventHeroProps) {
  const { label: categoryLabel, icon: CategoryIcon } = categoryConfig[category];
  const days = countEventDays(startDate, endDate);
  const temCapa = Boolean(capa ?? photoUrl);

  return (
    <header className="@container relative isolate overflow-hidden bg-hubee-900 text-hubee-50">
      {capa ?? (photoUrl ? (
        <Image
          src={photoUrl}
          alt=""
          fill
          priority
          unoptimized
          sizes="100vw"
          className="-z-10 object-cover"
        />
      ) : (
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-hubee-900">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgb(252_178_1/0.35),transparent_55%)]" />
          <HexPattern className="text-hubee-750/70" />
        </div>
      ))}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-linear-to-t from-hubee-900/95 via-hubee-900/50 to-hubee-900/10 @min-[48rem]:bg-linear-to-r @min-[48rem]:from-hubee-900/90 @min-[48rem]:via-hubee-900/40 @min-[48rem]:to-transparent"
      />

      <div
        className={cn(
          heroContainerClassName,
          "relative flex flex-col justify-center py-10 @min-[48rem]:py-12",
          temCapa ? "min-h-80 @min-[48rem]:min-h-104" : "min-h-60 @min-[48rem]:min-h-72",
        )}
      >
        {tagline && (
          <p className="text-[10px] font-semibold tracking-[0.2em] text-hubee-400 uppercase @min-[48rem]:text-xs">{tagline}</p>
        )}
        <h1
          id="evento-titulo"
          className="mt-2 max-w-2xl font-heading text-3xl leading-tight font-bold tracking-tight text-white @min-[48rem]:mt-3 @min-[48rem]:text-5xl"
        >
          {title}
        </h1>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 @min-[48rem]:mt-4">
          <div>
            <p className="flex items-center gap-2 text-sm text-hubee-50">
              <CalendarDays aria-hidden="true" className="size-4" />
              <time dateTime={`${startDate}/${endDate}`}>{formatEventDateRange(startDate, endDate)}</time>
            </p>

            <ul aria-label="Categoria e classificação" className="mt-3 flex flex-wrap gap-2">
              <li className="inline-flex items-center gap-1 rounded-md bg-hubee-400 px-2 py-1 text-xs font-semibold text-hubee-800">
                <CategoryIcon aria-hidden="true" className="size-3.5" />
                {categoryLabel}
              </li>
              {days > 1 && (
                <li className="inline-flex items-center rounded-md bg-hubee-50/15 px-2 py-1 text-xs font-semibold text-hubee-50">
                  {days} dias de evento
                </li>
              )}
              {ageRating && <AgeRatingBadge rating={ageRating} />}
            </ul>
          </div>

          <ShareButton title={title} />
        </div>
      </div>
    </header>
  );
}

function AgeRatingBadge({ rating }: { rating: NonNullable<EventDetails["ageRating"]> }) {
  const { short, label } = formatAgeRating(rating);
  const isFree = rating === "L";

  return (
    <li
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs",
        isFree ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700",
      )}
    >
      <span aria-hidden="true" className="font-bold">
        {short}
      </span>
      {!isFree && <span aria-hidden="true">Anos</span>}
      <span className="sr-only">{label}</span>
    </li>
  );
}
