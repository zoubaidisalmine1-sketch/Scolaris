import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL, type DisplayStatus } from "@/lib/payments";

const VARIANT = { PAYE: "success", PARTIEL: "warning", IMPAYE: "neutral", EN_RETARD: "danger" } as const;

export function PaymentStatusBadge({ status }: { status: DisplayStatus }) {
  return <Badge variant={VARIANT[status]}>{STATUS_LABEL[status]}</Badge>;
}
