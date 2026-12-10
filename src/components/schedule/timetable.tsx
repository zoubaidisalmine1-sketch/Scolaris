import Link from "next/link";
import { DAYS } from "@/lib/teacher-access";
import { Card, CardContent } from "@/components/ui/card";

export type Slot = {
  id: number; dayOfWeek: number; startTime: string; endTime: string; room: string | null;
  subject: string; teacher: string; className: string;
};

/** Emploi du temps de la semaine : une colonne par jour, cours triés par heure. */
export function Timetable({ slots, show, editable }: { slots: Slot[]; show: "teacher" | "class"; editable: boolean }) {
  return (
    <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
      {DAYS.map((d) => {
        const list = slots.filter((s) => s.dayOfWeek === d.value).sort((a, b) => a.startTime.localeCompare(b.startTime));
        return (
          <Card key={d.value}>
            <CardContent className="p-4">
              <h3 className="mb-3 text-sm font-semibold">{d.label}</h3>
              {list.length === 0 ? (
                <p className="text-xs text-muted-foreground">Aucun cours</p>
              ) : (
                <ul className="space-y-2">
                  {list.map((s) => {
                    const body = (
                      <>
                        <span className="block text-xs font-medium tabular-nums text-primary">{s.startTime} – {s.endTime}</span>
                        <span className="block text-sm font-medium">{s.subject}</span>
                        <span className="block text-xs text-muted-foreground">
                          {show === "teacher" ? s.teacher : `Classe ${s.className}`}{s.room ? ` · ${s.room}` : ""}
                        </span>
                      </>
                    );
                    return (
                      <li key={s.id}>
                        {editable ? (
                          <Link href={`/emploi-du-temps/${s.id}/modifier`} className="block rounded-xl border p-2.5 transition-colors hover:bg-muted">{body}</Link>
                        ) : (
                          <div className="rounded-xl border p-2.5">{body}</div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
