import Link from "next/link";
import { notFound } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { CalendarClock, Percent, TriangleAlert, Wallet } from "lucide-react";
import { requireSession } from "@/lib/session";
import { scopedDb } from "@/lib/scoped-db";
import { studentScope } from "@/lib/student-access";
import { remindOverdue } from "@/app/actions/payments";
import { displayStatus, fmtMoney, PAYMENT_TYPES, remaining, STATUS_LABEL } from "@/lib/payments";
import { formatDate } from "@/lib/format";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { PageHeading } from "@/components/common/page-heading";
import { Table, Th, Td, EmptyRow } from "@/components/common/table";
import { Pagination } from "@/components/common/pagination";
import { StatGrid } from "@/components/dashboard/stat-grid";
import { PaymentStatusBadge } from "@/components/payments/status-badge";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 15;

type SP = { q?: string; type?: string; statut?: string; classe?: string; eleve?: string; page?: string; cree?: string; ignores?: string; doublons?: string };

export default async function PaiementsPage({ searchParams }: { searchParams: SP }) {
  const user = await requireSession();
  // Paiements : Admin de l'école (gestion) et Parent (SES enfants). Ni Élève, ni Enseignant, ni Super Admin.
  if (user.schoolId == null || (user.role !== "ADMIN" && user.role !== "PARENT")) notFound();
  const db = scopedDb(user.schoolId);
  const isAdmin = user.role === "ADMIN";

  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);

  // Périmètre : Admin = toute son école ; Parent = uniquement les échéances de SES enfants (parentId = lui).
  let scopeWhere: Prisma.PaymentWhereInput = {};
  let kids: { id: number; name: string }[] = [];
  if (!isAdmin) {
    const parent = await db.parent.findFirst({ where: { userId: Number(user.id) } });
    scopeWhere = { parentId: parent?.id ?? -1 };
    const scope = await studentScope(user, db);
    const list = scope ? await db.student.findMany({ where: scope, orderBy: { firstName: "asc" } }) : [];
    kids = list.map((k) => ({ id: k.id, name: `${k.firstName} ${k.lastName}` }));
  }

  const q = (searchParams.q ?? "").trim();
  const type = Object.keys(PAYMENT_TYPES).includes(searchParams.type ?? "") ? searchParams.type : undefined;
  const statut = ["PAYE", "PARTIEL", "IMPAYE", "EN_RETARD"].includes(searchParams.statut ?? "") ? searchParams.statut : undefined;
  const classe = Number(searchParams.classe) || undefined;
  const eleve = Number(searchParams.eleve) || undefined;
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const statusWhere: Prisma.PaymentWhereInput =
    statut === "PAYE" ? { status: "PAYE" }
    : statut === "PARTIEL" ? { status: "PARTIEL", dueDate: { gte: today } }
    : statut === "IMPAYE" ? { status: "IMPAYE", dueDate: { gte: today } }
    : statut === "EN_RETARD" ? { status: { not: "PAYE" }, dueDate: { lt: today } }
    : {};

  const where: Prisma.PaymentWhereInput = {
    AND: [
      scopeWhere, statusWhere,
      type ? { type } : {},
      eleve ? { studentId: eleve } : {},
      classe ? { student: { classId: classe } } : {},
      q ? { student: { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }, { matricule: { contains: q } }] } } : {},
    ],
  };

  const [total, payments, all, classes] = await Promise.all([
    db.payment.count({ where }),
    db.payment.findMany({
      where, orderBy: [{ dueDate: "desc" }, { id: "desc" }], skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
      include: { student: { include: { schoolClass: true } } },
    }),
    db.payment.findMany({ where: scopeWhere, select: { amount: true, paidAmount: true, dueDate: true } }),
    isAdmin ? db.schoolClass.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }) : Promise.resolve([]),
  ]);

  // Chiffres clés sur tout le périmètre (pas seulement la page affichée).
  const billed = all.reduce((n, p) => n + p.amount, 0);
  const collected = all.reduce((n, p) => n + p.paidAmount, 0);
  const rest = Math.max(0, billed - collected);
  const rate = billed > 0 ? Math.round((collected / billed) * 100) : 0;
  const late = all.filter((p) => displayStatus(p) === "EN_RETARD");
  const lateRest = late.reduce((n, p) => n + remaining(p), 0);
  const nextDue = all.filter((p) => remaining(p) > 0 && p.dueDate >= today).sort((a, b) => +a.dueDate - +b.dueDate)[0];

  const params: Record<string, string> = {};
  if (q) params.q = q;
  if (type) params.type = type;
  if (statut) params.statut = statut;
  if (classe) params.classe = String(classe);
  if (eleve) params.eleve = String(eleve);
  const filtered = Object.keys(params).length > 0;

  const created = Number(searchParams.cree) || 0;
  const ignored = Number(searchParams.ignores) || 0;
  const duplicates = Number(searchParams.doublons) || 0;

  return (
    <>
      <PageHeading
        title="Paiements"
        subtitle={isAdmin ? "Échéances, encaissements, reçus et relances." : "Les paiements de vos enfants : montants payés, restes à payer et reçus."}
        actions={isAdmin && <Link href="/paiements/nouveau" className={buttonVariants()}>Nouvelle échéance</Link>}
      />

      {isAdmin && created > 0 && (
        <p role="status" className="mb-4 rounded-xl bg-success/10 px-3 py-2.5 text-sm text-success-foreground">
          {created} échéance{created > 1 ? "s" : ""} créée{created > 1 ? "s" : ""}.
          {ignored > 0 && ` ${ignored} élève(s) ignoré(s) car sans parent rattaché.`}
          {duplicates > 0 && ` ${duplicates} échéance(s) ignorée(s) car déjà créée(s).`}
        </p>
      )}

      {isAdmin ? (
        <StatGrid
          items={[
            { label: "Total facturé", value: fmtMoney(billed), icon: Wallet, hint: "Toutes les échéances" },
            { label: "Encaissé", value: fmtMoney(collected), icon: Wallet, tone: "success", hint: `Reste à encaisser : ${fmtMoney(rest)}` },
            { label: "Taux de recouvrement", value: `${rate} %`, icon: Percent, tone: rate >= 80 ? "success" : rate >= 60 ? "warning" : "danger", hint: "Encaissé / facturé" },
            { label: "En retard", value: String(late.length), icon: TriangleAlert, tone: late.length > 0 ? "danger" : "primary", hint: `${fmtMoney(lateRest)} à relancer` },
          ]}
        />
      ) : (
        <StatGrid
          items={[
            { label: "Reste à payer", value: fmtMoney(rest), icon: Wallet, tone: late.length > 0 ? "warning" : "primary", hint: late.length > 0 ? `dont ${fmtMoney(lateRest)} en retard` : "Aucun retard" },
            { label: "Déjà payé", value: fmtMoney(collected), icon: Wallet, tone: "success", hint: `Sur ${fmtMoney(billed)} facturés` },
            { label: "Prochaine échéance", value: nextDue ? formatDate(nextDue.dueDate) : "—", icon: CalendarClock, hint: nextDue ? `${fmtMoney(remaining(nextDue))} à payer` : "Aucune échéance à venir" },
          ]}
        />
      )}

      <Card className="mt-4">
        <CardContent>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <form method="get" className="flex flex-1 flex-wrap items-end gap-3">
              {isAdmin && (
                <div className="min-w-[180px] flex-1">
                  <label htmlFor="q" className="mb-1.5 block text-sm font-medium">Recherche</label>
                  <Input id="q" name="q" defaultValue={q} placeholder="Nom, prénom ou matricule" />
                </div>
              )}
              {isAdmin && (
                <div className="w-36">
                  <label htmlFor="classe" className="mb-1.5 block text-sm font-medium">Classe</label>
                  <Select id="classe" name="classe" defaultValue={classe ? String(classe) : ""}>
                    <option value="">Toutes</option>
                    {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </div>
              )}
              {!isAdmin && kids.length > 1 && (
                <div className="w-48">
                  <label htmlFor="eleve" className="mb-1.5 block text-sm font-medium">Enfant</label>
                  <Select id="eleve" name="eleve" defaultValue={eleve ? String(eleve) : ""}>
                    <option value="">Tous mes enfants</option>
                    {kids.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                  </Select>
                </div>
              )}
              <div className="w-40">
                <label htmlFor="type" className="mb-1.5 block text-sm font-medium">Type</label>
                <Select id="type" name="type" defaultValue={type ?? ""}>
                  <option value="">Tous</option>
                  {Object.entries(PAYMENT_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
              </div>
              <div className="w-40">
                <label htmlFor="statut" className="mb-1.5 block text-sm font-medium">Statut</label>
                <Select id="statut" name="statut" defaultValue={statut ?? ""}>
                  <option value="">Tous</option>
                  {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
              </div>
              <Button type="submit" variant="outline">Filtrer</Button>
              {filtered && <Link href="/paiements" className={buttonVariants({ variant: "ghost" })}>Réinitialiser</Link>}
            </form>

            {isAdmin && late.length > 0 && (
              <form action={remindOverdue}>
                <Button type="submit" variant="outline">Relancer les parents en retard ({late.length})</Button>
              </form>
            )}
          </div>

          <Table>
            <thead>
              <tr>
                {isAdmin ? <Th>Élève</Th> : <Th>Enfant</Th>}
                <Th>Type</Th><Th>Échéance</Th><Th>Montant</Th><Th>Payé</Th><Th>Reste</Th><Th>Statut</Th>
                <Th><span className="sr-only">Actions</span></Th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 ? (
                <EmptyRow colSpan={8}>{filtered ? "Aucune échéance ne correspond à ces critères." : "Aucune échéance."}</EmptyRow>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}>
                    <Td>
                      <p className="font-medium">{p.student.lastName} {p.student.firstName}</p>
                      <p className="text-xs text-muted-foreground">{p.student.schoolClass?.name ?? "—"}</p>
                    </Td>
                    <Td>{PAYMENT_TYPES[p.type] ?? p.type}</Td>
                    <Td className="whitespace-nowrap">{formatDate(p.dueDate)}</Td>
                    <Td className="tabular-nums">{fmtMoney(p.amount)}</Td>
                    <Td className="tabular-nums">{fmtMoney(p.paidAmount)}</Td>
                    <Td className="tabular-nums font-medium">{fmtMoney(remaining(p))}</Td>
                    <Td><PaymentStatusBadge status={displayStatus(p)} /></Td>
                    <Td className="text-right">
                      <Link href={`/paiements/${p.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                        {isAdmin && remaining(p) > 0 ? "Encaisser" : "Détail"}
                      </Link>
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
          <Pagination page={page} pages={Math.ceil(total / PAGE_SIZE)} basePath="/paiements" params={params} />
        </CardContent>
      </Card>
    </>
  );
}
