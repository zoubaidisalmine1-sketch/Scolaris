import Link from "next/link";
import { KIND_STYLE, type CalItem } from "@/lib/calendar-data";
import { cn } from "@/lib/utils";

const WEEK = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

/** Vue mois : grille de 7 colonnes (semaine du lundi au dimanche), éléments par jour. */
export function MonthGrid({ year, month, items, today, editable }: { year: number; month: number; items: CalItem[]; today: string; editable: boolean }) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  const cells = Math.ceil((offset + daysInMonth) / 7) * 7;

  const days = Array.from({ length: cells }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 1, 1 - offset + i));
    return { iso: d.toISOString().slice(0, 10), num: d.getUTCDate(), inMonth: d.getUTCMonth() === month - 1 };
  });

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[720px]">
        <div className="grid grid-cols-7 border-b pb-2 text-xs font-medium text-muted-foreground">
          {WEEK.map((w) => <div key={w} className="px-2">{w}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const list = d.inMonth ? items.filter((i) => i.start <= d.iso && i.end >= d.iso) : [];
            return (
              <div key={d.iso} className={cn("min-h-[96px] border-b border-r p-1.5", !d.inMonth && "bg-muted/50")}>
                <span
                  className={cn(
                    "inline-flex size-6 items-center justify-center rounded-full text-xs tabular-nums",
                    d.iso === today ? "bg-primary font-semibold text-primary-foreground" : d.inMonth ? "text-foreground" : "text-muted-foreground/60"
                  )}
                  aria-label={d.iso === today ? `${d.num}, aujourd’hui` : undefined}
                >
                  {d.num}
                </span>
                <ul className="mt-1 space-y-1">
                  {list.slice(0, 3).map((i) => {
                    const chip = cn("block truncate rounded px-1.5 py-0.5 text-[11px] leading-4", KIND_STYLE[i.kind]);
                    return (
                      <li key={i.key} title={`${i.title}${i.detail ? ` — ${i.detail}` : ""}`}>
                        {editable && i.eventId ? <Link href={`/calendrier/${i.eventId}/modifier`} className={chip}>{i.title}</Link> : <span className={chip}>{i.title}</span>}
                      </li>
                    );
                  })}
                  {list.length > 3 && <li className="px-1 text-[11px] text-muted-foreground">+ {list.length - 3} autre(s)</li>}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
