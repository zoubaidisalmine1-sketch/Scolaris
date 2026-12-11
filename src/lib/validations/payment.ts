import { z } from "zod";
import { decimal, reqDate, reqId } from "./common";

export const chargeSchema = z.object({
  target: z.string().regex(/^(ELEVE|CLASSE)-\d+$/, "Choisissez un élève ou une classe."),
  type: z.enum(["SCOLARITE", "SCOLARITE_S1", "SCOLARITE_S2", "SCOLARITE_BOTH", "CANTINE", "TRANSPORT", "ACTIVITE"], { errorMap: () => ({ message: "Choisissez le type de paiement." }) }),
  amount: decimal(1, 100000, "Le montant doit être compris entre 1 et 100 000 TND."),
  dueDate: reqDate,
});

export const recordSchema = z.object({
  paymentId: reqId("Échéance introuvable."),
  amount: decimal(0.01, 100000, "Le montant doit être compris entre 0,01 et 100 000 TND."),
  method: z.enum(["ESPECES", "CHEQUE", "VIREMENT", "CARTE"], { errorMap: () => ({ message: "Choisissez le mode de paiement." }) }),
  paidAt: reqDate.refine((d) => d <= new Date(), "La date du paiement ne peut pas être dans le futur."),
});
