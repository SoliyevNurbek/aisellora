import { z } from "zod";

export const inboundTelegramMessageSchema = z.object({
  sellerId: z.string().min(1),
  telegramUserId: z.string().min(1),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  username: z.string().optional(),
  message: z.string().min(1),
  phone: z.string().optional(),
  location: z.string().optional(),
  locationLat: z.number().optional(),
  locationLng: z.number().optional(),
});
