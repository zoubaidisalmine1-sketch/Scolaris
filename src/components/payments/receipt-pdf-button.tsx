"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export type ReceiptData = {
  schoolName: string;
  number: string;
  date: string;
  student: string;
  className: string;
  parent: string;
  type: string;
  reference: string;
  method: string;
  amount: string;
  balanceAfter: string;
};

/** Export PDF du reçu, généré dans le navigateur à partir des données déjà autorisées côté serveur. */
export function ReceiptPdfButton({ receipt }: { receipt: ReceiptData }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ unit: "mm", format: "a5" });
      const r = receipt;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.text(r.schoolName, 14, 18);
      doc.setFontSize(12);
      doc.text(`Recu de paiement ${r.number}`, 14, 27);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`Date : ${r.date}`, 14, 34);

      const rows: [string, string][] = [
        ["Eleve", `${r.student} (classe ${r.className})`],
        ["Parent", r.parent],
        ["Objet", `${r.type} - ref. ${r.reference}`],
        ["Mode de paiement", r.method],
      ];
      let y = 46;
      for (const [label, value] of rows) {
        doc.setTextColor(110);
        doc.text(label, 14, y);
        doc.setTextColor(20);
        doc.text(value, 56, y);
        y += 8;
      }

      doc.setDrawColor(79, 70, 229);
      doc.line(14, y, 134, y);
      y += 10;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.text(`Montant recu : ${r.amount}`, 14, y);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text(`Reste a payer apres ce paiement : ${r.balanceAfter}`, 14, y + 8);

      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text("Document genere par Scolaris. Montants en dinars tunisiens (TND).", 14, 138);

      doc.save(`${r.number}.pdf`);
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
