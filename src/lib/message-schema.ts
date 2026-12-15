import { z } from "zod";

export const contactMessageInputSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  message: z.string().trim().min(1).max(5000),
});

export const contactMessageSchema = contactMessageInputSchema.extend({
  id: z.string().trim().min(1).max(128),
  createdAt: z.string().trim().min(1).max(64),
  read: z.boolean(),
});

export const contactMessagePatchSchema = z.object({
  id: z.string().trim().min(1).max(128),
  read: z.boolean(),
});

export const contactMessageDeleteQuerySchema = z.object({
  id: z.string().trim().min(1).max(128),
});

export type ContactMessage = z.infer<typeof contactMessageSchema>;
export type ContactMessageInput = z.infer<typeof contactMessageInputSchema>;
