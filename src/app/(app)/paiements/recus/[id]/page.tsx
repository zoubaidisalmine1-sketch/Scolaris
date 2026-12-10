import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { fmtMoney, METHODS, PAYMENT_TYPES } from "@/lib/payments";
import { formatDate } from "@/lib/format";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeading } from "@/components/common/page-heading";
import { ReceiptPdfButton, type ReceiptData } from "@/components/payments/receipt-pdf-button";

export const dynamic = "force-dynamic";

export default async function RecuPage({ params }: { params: { id: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || (user.role !== "ADMIN" && user.role !== "PARENT")) notFound();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();
  const db = scopedDb(user.schoolId); // le reçu d'une autre école n'est jamais trouvé

  const r = await db.paymentReceipt.findFirst({
    where: { id },
    include: { payment: { include: { student: { include: { schoolClass: true } }, parent: { include: { user: true } } } } },
  });
  if (!r) notFound();

  // Un parent ne peut ouvrir que les reçus de SES enfants.
  if (user.role === "PARENT") {
    const parent = await db.parent.findFirst({ where: { userId: Number(user.id) } });
    if (!parent || r.payment.parentId !== parent.id) notFound();
  }

  const p = r.payment;
  const data: ReceiptData = {
    schoolName: user.schoolName ?? "École",
    number: r.number,
    date: formatDate(r.paidAt),
    student: `${p.student.firstName} ${p.student.lastName}`,
    className: p.student.schoolClass?.name ?? "—",
    parent: p.parent.user.name,
    type: PAYMENT_TYPES[p.type] ?? p.type,
    reference: p.receiptNumber,
    method: METHODS[r.method] ?? r.method,
    amount: fmtMoney(r.amount),
    balanceAfter: fmtMoney(r.balanceAfter),
  };

  const rows: [string, string][] = [
    ["Date", data.date],
    ["Élève", `${data.student} (classe ${data.className})`],
    ["Parent", data.parent],
    ["Objet", `${data.type} — réf. ${data.reference}`],
    ["Mode de paiement", data.method],
  ];

  return (
    <>
      <PageHeading
        title={`Reçu ${r.number}`}
        actions={
          <>
            <Link href={`/paiements/${p.id}`} className={buttonVariants({ variant: "outline" })}>Retour à l’échéance</Link>
            <ReceiptPdfButton receipt={data} />
          </>
        }
      />
      <Card className="max-w-2xl">
        <CardContent className="space-y-5">
          <div className="border-b pb-4">
            <p className="text-lg font-semibold">{data.schoolName}</p>
            <p className="text-sm text-muted-foreground">Reçu de paiement n° <span className="font-mono">{r.number}</span></p>
          </div>
          <dl className="grid gap-3 sm:grid-cols-[170px_1fr]">
            {rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="text-sm font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="rounded-xl bg-muted p-4">
            <p className="text-sm text-muted-foreground">Montant reçu</p>
            <p className="text-2xl font-semibold tabular-nums">{data.amount}</p>
            <p className="mt-1 text-sm text-muted-foreground">Reste à payer après ce paiement : {data.balanceAfter}</p>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
