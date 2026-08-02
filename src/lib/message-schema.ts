import { z } from "zod";

export const contactMessageInputSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email().max(200),
  message: z.string().min(1).max(5000),
});

export const contactMessageSchema = contactMessageInputSchema.extend({
  id: z.string(),
  createdAt: z.string(),
  read: z.boolean(),
});

export type ContactMessage = z.infer<typeof contactMessageSchema>;
export type ContactMessageInput = z.infer<typeof contactMessageInputSchema>;
