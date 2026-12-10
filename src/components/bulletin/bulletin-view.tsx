import type { BulletinData } from "@/lib/bulletin";
import { fmtNote } from "@/lib/grades";
import { Card, CardContent } from "@/components/ui/card";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { Note } from "@/components/grades/badges";

export function BulletinView({ b }: { b: BulletinData }) {
  return (
    <Card>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
          <div>
            <p className="text-lg font-semibold">{b.schoolName}</p>
            <p className="text-sm text-muted-foreground">Bulletin scolaire · {b.trimesterLabel} · Année {b.schoolYear}</p>
          </div>
          <dl className="text-sm">
            <div className="flex gap-2"><dt className="text-muted-foreground">Élève :</dt><dd className="font-medium">{b.student.name}</dd></div>
            <div className="flex gap-2"><dt className="text-muted-foreground">Classe :</dt><dd className="font-medium">{b.student.className}</dd></div>
            <div className="flex gap-2"><dt className="text-muted-foreground">Matricule :</dt><dd className="font-mono">{b.student.matricule}</dd></div>
          </dl>
        </div>

        <Table>
          <thead>
            <tr><Th>Matière</Th><Th>Coef.</Th><Th>Moyenne /20</Th><Th>Moyenne classe</Th><Th>Enseignant</Th><Th>Appréciation</Th></tr>
          </thead>
          <tbody>
            {b.subjects.length === 0 ? (
              <EmptyRow colSpan={6}>Aucune matière affectée à cette classe.</EmptyRow>
            ) : (
              b.subjects.map((s) => (
                <tr key={s.id}>
                  <Td className="font-medium">{s.name}</Td>
                  <Td className="tabular-nums">{String(s.coefficient).replace(".", ",")}</Td>
                  <Td className="font-medium"><Note value={s.average} /></Td>
                  <Td><Note value={s.classAverage} /></Td>
                  <Td>{s.teacher}</Td>
                  <Td className="text-muted-foreground">{s.appreciation}</Td>
                </tr>
              ))
            )}
            <tr className="bg-muted/60">
              <Td className="font-semibold" colSpan={2}>Moyenne générale</Td>
              <Td className="font-semibold"><Note value={b.general} /></Td>
              <Td className="font-medium">{fmtNote(b.classGeneral)}</Td>
              <Td className="font-medium" colSpan={2}>Rang : {b.rankText}</Td>
            </tr>
          </tbody>
        </Table>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border p-4">
            <p className="text-sm font-medium">Appréciation générale</p>
            <p className="mt-1 text-sm text-muted-foreground">{b.generalAppreciation}</p>
            <p className="mt-2 text-xs text-muted-foreground">Appréciation générée automatiquement à partir de la moyenne.</p>
          </div>
          <div className="rounded-xl border p-4">
            <p className="text-sm font-medium">Assiduité sur le trimestre</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {b.attendance.absentJustified} absence(s) justifiée(s) · {b.attendance.absentUnjustified} non justifiée(s) ·{" "}
              {b.attendance.late} retard(s) ({b.attendance.lateMinutes} min)
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
