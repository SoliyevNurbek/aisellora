import OpenAI from "openai";
import { env } from "../config/env";

export const aiClient = new OpenAI({
  apiKey: env.AI_API_KEY,
  baseURL: env.AI_BASE_URL,
});
