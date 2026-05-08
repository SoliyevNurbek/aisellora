import { env } from "../../config/env";
import type { Product } from "@prisma/client";
import type { SupportedLanguage } from "./languageDetector";

export type OrderState =
  | "IDLE"
  | "BROWSING"
  | "PRODUCT_SELECTED"
  | "WAITING_DELIVERY_METHOD"
  | "WAITING_ADDRESS"
  | "WAITING_PHONE"
  | "WAITING_PAYMENT_METHOD"
  | "WAITING_CONFIRMATION"
  | "COMPLETED"
  | "CANCELLED";

export type SalesSession = {
  sellerId: string;
  userId: string;
  language: SupportedLanguage;
  lastIntent?: string;
  lastCategory?: string;
  lastProductQuery?: string;
  lastProduct?: Product;
  matchedProducts: Product[];
  unavailableProductQuery?: string;
  budget?: number;
  preferences: string[];
  selectedProducts: Product[];
  orderState: OrderState;
  locationLat?: number;
  locationLng?: number;
  addressText?: string;
  lastBotReply?: string;
  fallbackCount: number;
  updatedAt: number;
  selectedProduct?: Product;
  deliveryMethod?: "delivery" | "pickup";
  phone?: string;
  paymentMethod?: string;
  subtotal?: number;
  deliveryFee?: number;
  total?: number;
};

const SESSION_TTL_MS = env.ORDER_SESSION_TIMEOUT_MINUTES * 60 * 1000;

function buildKey(userId: string, sellerId: string) {
  return `${sellerId}:${userId}`;
}

class SalesSessionStore {
  private readonly store = new Map<string, SalesSession>();

  getOrCreate(userId: string, sellerId: string) {
    this.clearExpired();
    const key = buildKey(userId, sellerId);
    const existing = this.store.get(key);

    if (existing) {
      existing.updatedAt = Date.now();
      return existing;
    }

    const session: SalesSession = {
      sellerId,
      userId,
      language: "uz",
      preferences: [],
      matchedProducts: [],
      selectedProducts: [],
      orderState: "IDLE",
      fallbackCount: 0,
      updatedAt: Date.now(),
    };

    this.store.set(key, session);
    return session;
  }

  save(session: SalesSession) {
    session.updatedAt = Date.now();
    this.store.set(buildKey(session.userId, session.sellerId), session);
    return session;
  }

  clear(userId: string, sellerId: string) {
    this.store.delete(buildKey(userId, sellerId));
  }

  private clearExpired() {
    const now = Date.now();
    for (const [key, session] of this.store.entries()) {
      if (now - session.updatedAt > SESSION_TTL_MS) {
        this.store.delete(key);
      }
    }
  }
}

export const sessionStore = new SalesSessionStore();
