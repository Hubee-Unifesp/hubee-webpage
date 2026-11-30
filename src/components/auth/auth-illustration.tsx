"use client";

import { useRef } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { Honeycomb, type HoneycombCell } from "@/components/ui/honeycomb";
import { useFlyingBee } from "@/components/home/hero-section";

const singleCell: readonly HoneycombCell[] = [[0, 0]];

const desktopCells: readonly HoneycombCell[] = [
  [0, 0], [0, 2], [0, 4],
  [1, 1], [1, 3], [1, 5], [1, 7],
  [2, 0], [2, 2], [2, 4],
  [3, 1], [3, 3], [3, 5], [3, 7],
];

const outlinedCell = "fill-none stroke-hubee-800 stroke-1 dark:stroke-hubee-50";

const mobileCells = [
  { left: "-15%", top: "40%", width: "40%", className: "fill-hubee-neutral-50 stroke-none dark:opacity-15" },
  { left: "0%", top: "0%", width: "40%", className: outlinedCell },
  { left: "10%", top: "40%", width: "40%", className: outlinedCell },
  { left: "30%", top: "0%", width: "30%", className: cn(outlinedCell, "[stroke-width:0.5]") },
  { left: "35%", top: "50%", width: "40%", className: outlinedCell },
];

const desktopHive = "absolute top-0 left-[11.3%] w-[92.4%] -translate-y-[14.3%]";

export function AuthIllustration({ className }: { className?: string }) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const beeRef = useRef<HTMLDivElement>(null);
  const perchRef = useRef<HTMLSpanElement>(null);
  useFlyingBee(sectionRef, beeRef, perchRef);

  return (
    <div
      ref={sectionRef}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 z-0 h-50 overflow-hidden lg:pointer-events-auto lg:inset-y-0 lg:left-auto lg:right-0 lg:h-full lg:w-[37%]",
        className,
      )}
    >
      <div className="relative h-full w-full lg:hidden">
        {mobileCells.map(({ left, top, width, className: cellClassName }) => (
          <Honeycomb
            key={`${left}-${top}`}
            cells={singleCell}
            className={cn("absolute h-auto", cellClassName)}
            style={{ left, top, width }}
          />
        ))}
      </div>
      <div className={cn(desktopHive, "hidden lg:block")}>
        <Honeycomb
          cells={desktopCells}
          className="block h-auto w-full fill-hubee-750/70 stroke-hubee-700 stroke-2 dark:fill-hubee-400/10 dark:stroke-hubee-400/40"
        />
        <span ref={perchRef} className="absolute top-[44.5%] left-[38.6%] size-0" />
      </div>
      <div className="hero-hive-glow absolute inset-0 hidden lg:block">
        <Honeycomb
          cells={desktopCells}
          className={cn(desktopHive, "h-auto fill-hubee-400/15 stroke-hubee-500 stroke-2 dark:stroke-hubee-400/60")}
        />
      </div>
      <div
        ref={beeRef}
        className="pointer-events-none absolute top-0 left-0 z-10 -mt-9 -ml-9 hidden size-[72px] will-change-transform lg:block"
      >
        <Image
          src="/logo/logo-icon/LogoMono_yellow.svg"
          alt=""
          width={72}
          height={72}
          className="hero-bee size-full object-contain"
          priority
        />
      </div>
    </div>
  );
}
