import OpenAI from "openai";
import { env } from "../../config/env";
import type { SupportedLanguage } from "../sales-engine/languageDetector";
import type { EngineIntent } from "../sales-engine/intentClassifier";
import type { OrderState } from "../sales-engine/sessionStore";

const geminiClient = new OpenAI({
  apiKey: env.GEMINI_API_KEY ?? env.AI_API_KEY,
  baseURL: env.OPENAI_BASE_URL ?? env.AI_BASE_URL,
});

export async function generateResponse(input: {
  language: SupportedLanguage;
  intent: EngineIntent;
  category?: string;
  routeBranch: string;
  sellerId: string;
  sellerInfo?: {
    businessName?: string | null;
    deliveryInfo?: string | null;
    paymentInfo?: string | null;
    guaranteeInfo?: string | null;
    returnPolicy?: string | null;
    storeAddress?: string | null;
    workingHours?: string | null;
  };
  products: Array<{ name: string; price: string; description: string; benefit?: string; sellingPoints?: string[]; color?: string; size?: string; brand?: string }>;
  lastProduct?: { name: string; price: string; description: string; benefit?: string; sellingPoints?: string[] } | null;
  selectedProduct?: { name: string; price: string; description: string; benefit?: string; sellingPoints?: string[] } | null;
  userMessage: string;
  context: string;
  orderState: OrderState;
  deliveryMethod?: string;
  addressText?: string;
  locationLat?: number;
  locationLng?: number;
  phone?: string;
  paymentMethod?: string;
  subtotal?: number;
  deliveryFee?: number;
  total?: number;
}): Promise<string> {
  const systemPrompt = `You are a professional shop sales assistant.

Speak like a real human seller.

Language: ${input.language}

Rules:
- Be friendly and natural
- Do not sound like a robot
- Do not invent products
- Use only provided products
- Use only provided prices
- Guide the customer
- Ask helpful questions
- Build trust
- Do not repeat same phrases
- Be concise but helpful
- Do not change order state
- Do not ask for already provided information
- Do not claim a product exists if it is not in the provided products or context`;

  const userPrompt = `Structured context:
${JSON.stringify(
    {
      language: input.language,
      intent: input.intent,
      category: input.category ?? "unknown",
      routeBranch: input.routeBranch,
      userMessage: input.userMessage,
      sellerId: input.sellerId,
      sellerInfo: input.sellerInfo,
      products: input.products,
      lastProduct: input.lastProduct,
      selectedProduct: input.selectedProduct,
      orderState: input.orderState,
      deliveryMethod: input.deliveryMethod,
      addressText: input.addressText,
      locationLat: input.locationLat,
      locationLng: input.locationLng,
      phone: input.phone,
      paymentMethod: input.paymentMethod,
      subtotal: input.subtotal,
      deliveryFee: input.deliveryFee,
      total: input.total,
      deterministicReplyGuide: input.context,
    },
    null,
    2,
  )}

Task:
Generate a natural human-like reply using only this context.`;

  const response = await geminiClient.chat.completions.create({
    model: env.GEMINI_MODEL ?? env.AI_MODEL,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    temperature: 0.5,
  });

  return response.choices[0]?.message?.content?.trim() || input.context;
}
