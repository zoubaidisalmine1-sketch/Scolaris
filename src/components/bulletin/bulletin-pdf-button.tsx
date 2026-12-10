"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import type { BulletinData } from "@/lib/bulletin";
import { fmtNote } from "@/lib/grades";
import { Button } from "@/components/ui/button";

/**
 * Export PDF généré dans le navigateur à partir des données déjà autorisées côté serveur
 * (aucune route publique : l'utilisateur n'exporte que ce qu'il a le droit de voir).
 */
export function BulletinPdfButton({ bulletin }: { bulletin: BulletinData }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const b = bulletin;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.text(b.schoolName, 14, 18);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(11);
      doc.text(`Bulletin scolaire - ${b.trimesterLabel} - Annee ${b.schoolYear}`, 14, 25);

      doc.setFontSize(10);
      doc.text(`Eleve : ${b.student.name}`, 14, 35);
      doc.text(`Classe : ${b.student.className}`, 14, 41);
      doc.text(`Matricule : ${b.student.matricule}`, 14, 47);

      autoTable(doc, {
        startY: 54,
        head: [["Matiere", "Coef.", "Moyenne /20", "Moy. classe", "Enseignant", "Appreciation"]],
        body: b.subjects.map((s) => [
          s.name, String(s.coefficient).replace(".", ","), fmtNote(s.average), fmtNote(s.classAverage), s.teacher, s.appreciation,
        ]),
        foot: [["Moyenne generale", "", fmtNote(b.general), fmtNote(b.classGeneral), `Rang : ${b.rankText}`, ""]],
        styles: { font: "helvetica", fontSize: 9, cellPadding: 2.5 },
        headStyles: { fillColor: [79, 70, 229] },
        footStyles: { fillColor: [238, 240, 244], textColor: [20, 20, 30], fontStyle: "bold" },
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let y = ((doc as any).lastAutoTable?.finalY ?? 120) + 10;
      doc.setFont("helvetica", "bold");
      doc.text("Appreciation generale", 14, y);
      doc.setFont("helvetica", "normal");
      doc.text(`${b.generalAppreciation} (generee a partir de la moyenne)`, 14, y + 6);

      y += 16;
      doc.setFont("helvetica", "bold");
      doc.text("Assiduite sur le trimestre", 14, y);
      doc.setFont("helvetica", "normal");
      doc.text(
        `${b.attendance.absentJustified} absence(s) justifiee(s), ${b.attendance.absentUnjustified} non justifiee(s), ${b.attendance.late} retard(s) (${b.attendance.lateMinutes} min)`,
        14, y + 6
      );

      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text(`Document genere le ${new Date().toLocaleDateString("fr-FR")}. Notes sur 20.`, 14, 287);

      const slug = b.student.name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      doc.save(`bulletin-${slug}-${b.trimester}.pdf`);
    } catch {
      setError("L’export PDF a échoué. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <Button type="button" onClick={generate} disabled={busy}>
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Download aria-hidden />}
        Exporter en PDF
      </Button>
      {error && <p role="alert" className="text-sm text-danger-foreground">{error}</p>}
    </div>
  );
}
