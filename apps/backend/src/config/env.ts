import path from "node:path";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), "../../.env"), override: false });

const optionalNonEmptyString = z.preprocess((value) => {
  if (typeof value !== "string") {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}, z.string().min(1).optional());

const optionalUrlString = z.preprocess((value) => {
  if (typeof value !== "string") {
    return value;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}, z.string().url().optional());

const rawEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(1),
  JWT_EXPIRES_IN: z.string().default("7d"),
  APP_URL: z.string().url(),
  AI_API_KEY: optionalNonEmptyString,
  AI_MODEL: optionalNonEmptyString,
  AI_BASE_URL: optionalUrlString,
  GEMINI_API_KEY: optionalNonEmptyString,
  GEMINI_MODEL: optionalNonEmptyString,
  OPENAI_BASE_URL: optionalUrlString,
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(120),
  SUPER_ADMIN_LOGIN: optionalNonEmptyString,
  SUPER_ADMIN_EMAIL: optionalNonEmptyString,
  ORDER_SESSION_TIMEOUT_MINUTES: z.coerce.number().default(30),
});

const rawEnv = rawEnvSchema.parse(process.env);

const aiApiKey = rawEnv.AI_API_KEY ?? rawEnv.GEMINI_API_KEY;
const aiModel = rawEnv.AI_MODEL ?? rawEnv.GEMINI_MODEL ?? "gemini-2.5-flash";
const aiBaseUrl =
  rawEnv.AI_BASE_URL ??
  rawEnv.OPENAI_BASE_URL ??
  "https://generativelanguage.googleapis.com/v1beta/openai/";

export const env = {
  ...rawEnv,
  SUPER_ADMIN_LOGIN: rawEnv.SUPER_ADMIN_LOGIN ?? rawEnv.SUPER_ADMIN_EMAIL ?? "soliyevnurbek4243@gmail.com",
  AI_API_KEY: z.string().min(1).parse(aiApiKey),
  AI_MODEL: aiModel,
  AI_BASE_URL: aiBaseUrl,
};
