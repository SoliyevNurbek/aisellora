import path from "node:path";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), "../../.env"), override: false });

const schema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().min(1),
  BOT_API_BASE_URL: z.string().url(),
  DEFAULT_SELLER_ID: z.string().optional(),
});

export const env = schema.parse(process.env);
