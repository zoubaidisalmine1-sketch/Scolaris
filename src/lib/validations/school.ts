import { z } from "zod";
import { email, optDate, text } from "./common";

export const schoolSchema = z.object({
  name: text(120),
  adminName: text(120),
  adminEmail: email,
  status: z.enum(["trial", "active", "suspended"]),
  plan: z.enum(["basic", "standard", "premium"]),
  subscriptionEnd: optDate,
});
