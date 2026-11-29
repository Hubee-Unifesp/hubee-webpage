import { Suspense } from "react";
import type { Metadata } from "next";
import { AllEventsContent } from "@/components/eventos/all-events-content";
import { EventPageShell } from "@/components/eventos/detalhes/event-page-shell";
import { EventCardSkeleton } from "@/components/home/events/list-states";
import { Skeleton } from "@/components/skeleton";

export const metadata: Metadata = {
  title: "Explorar Eventos | Hubee",
  description:
    "Explore festas, shows, palestras e campeonatos das agremiações perto de você.",
};

function AllEventsFallback() {
  return (
    <EventPageShell label="Carregando eventos">
      <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-10 px-4 pt-3 pb-16 sm:px-8 md:gap-12 lg:px-12">
        <Skeleton className="h-[360px] w-full rounded-[32px] md:h-[420px]" />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 10 }, (_, idx) => (
            <EventCardSkeleton key={idx} />
          ))}
        </div>
      </div>
    </EventPageShell>
  );
}

export default function AllEventsPage() {
  return (
    <Suspense fallback={<AllEventsFallback />}>
      <AllEventsContent />
    </Suspense>
  );
}
