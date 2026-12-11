import { z } from "zod";
import { blank, email, text } from "./common";

export const settingsSchema = z.object({
  schoolName: text(120),
  adminName: text(120),
  adminEmail: email,
  currentPassword: z.string().min(1, "Saisissez votre mot de passe actuel."),
  newPassword: z.preprocess(blank, z.string().min(8, "Le nouveau mot de passe doit contenir au moins 8 caractères.").max(100).optional()),
  confirmPassword: z.string(),
}).superRefine((data, ctx) => {
  if (data.newPassword && data.newPassword !== data.confirmPassword) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["confirmPassword"], message: "Les mots de passe ne correspondent pas." });
  }
  if (!data.newPassword && data.confirmPassword) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["confirmPassword"], message: "Saisissez d’abord le nouveau mot de passe." });
  }
});
