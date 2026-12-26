import { z } from "zod";

/**
 * Zdarzenia Resend o losie wysłanego listu.
 *
 * `email.bounced` Resend zgłasza przy trwałym odrzuceniu przez serwer odbiorcy.
 * Chwilowe opóźnienia mają osobne zdarzenie i tu nie trafiają.
 */
export const zdarzenieDoreczenia = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("email.delivered"),
    data: z.object({ email_id: z.string().min(1).max(200) }),
  }),
  z.object({
    type: z.literal("email.bounced"),
    data: z.object({
      email_id: z.string().min(1).max(200),
      bounce: z.object({ message: z.string().optional() }).optional(),
    }),
  }),
]);
