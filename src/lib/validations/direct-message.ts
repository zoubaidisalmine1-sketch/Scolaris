import { z } from "zod";
import { optId } from "./common";

export const directMessageSchema = z.object({
  conversationId: optId,
  recipientId: optId,
  body: z.string().trim().min(1, "Écrivez un message avant de l’envoyer.").max(2000, "Le message ne peut pas dépasser 2000 caractères."),
}).superRefine((data, ctx) => {
  if (!!data.conversationId === !!data.recipientId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["recipientId"],
      message: "Choisissez un destinataire ou une conversation valide.",
    });
  }
});
