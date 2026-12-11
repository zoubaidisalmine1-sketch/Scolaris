import { z } from "zod";
import { optDate, reqId, text } from "./common";

export const schoolUpdateSchema = z.object({
  id: reqId("École introuvable."),
  name: text(120),
  status: z.enum(["trial", "active", "suspended", "archived"]),
  plan: z.enum(["basic", "standard", "premium"]),
  subscriptionEnd: optDate,
});
