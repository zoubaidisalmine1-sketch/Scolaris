import Link from "next/link";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { sendReminder } from "@/app/actions/payments";
import { displayStatus, fmtMoney, METHODS, PAYMENT_TYPES, remaining } from "@/lib/payments";
import { formatDate, formatDateTime, todayInput } from "@/lib/format";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { PaymentStatusBadge } from "@/components/payments/status-badge";
import { RecordPaymentForm } from "@/components/forms/record-payment-form";

export const dynamic = "force-dynamic";

export default async function PaiementDetail({ params }: { params: { id: string } }) {
  const user = await requireSession();
  if (user.schoolId == null || (user.role !== "ADMIN" && user.role !== "PARENT")) notFound();
  const id = Number(params.id);
  if (!Number.isInteger(id)) notFound();
  const db = scopedDb(user.schoolId);
  const isAdmin = user.role === "ADMIN";

  let scopeWhere: Prisma.PaymentWhereInput = {};
  if (!isAdmin) {
    const parent = await db.parent.findFirst({ where: { userId: Number(user.id) } });
    scopeWhere = { parentId: parent?.id ?? -1 }; // un parent n'ouvre que les échéances de SES enfants
  }

  const p = await db.payment.findFirst({
    where: { AND: [{ id }, scopeWhere] },
    include: { student: { include: { schoolClass: true } }, parent: { include: { user: true } }, receipts: { orderBy: [{ paidAt: "desc" }, { id: "desc" }] } },
  });
  if (!p) notFound();

  const rest = remaining(p);
  const status = displayStatus(p);
  const recentlyReminded = !!p.lastReminderAt && Date.now() - +p.lastReminderAt < 86400000;

  const rows: [string, React.ReactNode][] = [
    ["Élève", `${p.student.firstName} ${p.student.lastName}${p.student.schoolClass ? ` (classe ${p.student.schoolClass.name})` : ""}`],
    ["Type", PAYMENT_TYPES[p.type] ?? p.type],
    ["Référence", <span key="r" className="font-mono">{p.receiptNumber}</span>],
    ["Échéance", formatDate(p.dueDate)],
    ["Montant", fmtMoney(p.amount)],
    ["Déjà payé", fmtMoney(p.paidAmount)],
    ["Reste à payer", <strong key="rest">{fmtMoney(rest)}</strong>],
    ...(isAdmin ? ([["Parent", p.parent.user.name]] as [string, React.ReactNode][]) : []),
  ];

  return (
    <>
      <PageHeading
        title={`${PAYMENT_TYPES[p.type] ?? p.type} — ${p.student.firstName} ${p.student.lastName}`}
        actions={
          <>
            <Link href="/paiements" className={buttonVariants({ variant: "outline" })}>Retour</Link>
            {isAdmin && status === "EN_RETARD" && (
              recentlyReminded ? (
                <span className="text-sm text-muted-foreground">Relancé le {formatDateTime(p.lastReminderAt)}</span>
              ) : (
                <form action={sendReminder}>
                  <input type="hidden" name="id" value={p.id} />
                  <Button type="submit" variant="outline">Relancer le parent</Button>
                </form>
              )
            )}
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Échéance</CardTitle>
          <PaymentStatusBadge status={status} />
        </CardHeader>
        <CardContent>
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-0.5 text-sm font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          {isAdmin && p.lastReminderAt && <p className="mt-4 text-xs text-muted-foreground">Dernière relance : {formatDateTime(p.lastReminderAt)}</p>}
        </CardContent>
      </Card>

      {isAdmin && rest > 0 && (
        <Card className="mt-4">
          <CardHeader>
            <div>
              <CardTitle>Enregistrer un paiement</CardTitle>
              <CardDescription>Reste à payer : {fmtMoney(rest)}. Un paiement partiel est possible ; un reçu numéroté est créé et le parent est prévenu.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <RecordPaymentForm paymentId={p.id} rest={rest} today={todayInput()} />
          </CardContent>
        </Card>
      )}

      <Card className="mt-4">
        <CardHeader><CardTitle>Paiements et reçus</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <thead><tr><Th>Reçu</Th><Th>Date</Th><Th>Mode</Th><Th>Montant</Th><Th>Reste après</Th><Th><span className="sr-only">Actions</span></Th></tr></thead>
            <tbody>
              {p.receipts.length === 0 ? (
                <EmptyRow colSpan={6}>Aucun paiement enregistré pour cette échéance.</EmptyRow>
              ) : (
                p.receipts.map((r) => (
                  <tr key={r.id}>
                    <Td className="font-mono text-xs">{r.number}</Td>
                    <Td className="whitespace-nowrap">{formatDate(r.paidAt)}</Td>
                    <Td>{METHODS[r.method] ?? r.method}</Td>
                    <Td className="tabular-nums font-medium">{fmtMoney(r.amount)}</Td>
                    <Td className="tabular-nums">{fmtMoney(r.balanceAfter)}</Td>
                    <Td className="text-right">
                      <Link href={`/paiements/recus/${r.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Voir le reçu</Link>
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
