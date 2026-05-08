import type { BusinessProfile, Customer, Product } from "@prisma/client";
import type { AiSalesResponse } from "@sellora/shared";
import type { SupportedCategory } from "./categoryDetector";

export type Language = "uz" | "ru" | "en";

export type SalesIntent =
  | "GREETING"
  | "SMALL_TALK"
  | "CATALOG"
  | "UNAVAILABLE_CATEGORY"
  | "PRODUCT_SEARCH"
  | "ORDER_INTENT"
  | "PAYMENT_QUERY"
  | "DELIVERY_QUERY"
  | "UNKNOWN";

export type SessionState =
  | "IDLE"
  | "BROWSING"
  | "ORDER"
  | "ORDER_CONFIRM"
  | "WAITING_DELIVERY"
  | "WAITING_LOCATION"
  | "WAITING_PHONE"
  | "WAITING_PAYMENT"
  | "COMPLETED";

export type Session = {
  userId: string;
  sellerId: string;
  lastIntent?: SalesIntent;
  lastCategory?: SupportedCategory;
  budget?: number;
  preferences?: string[];
  selectedProducts?: Product[];
  state?: SessionState;
  updatedAt: number;
  language?: Language;
  selectedProduct?: Product;
  deliveryType?: "pickup" | "delivery";
  deliveryAddress?: string;
  phone?: string;
  lastBotReply?: string;
};

export type SalesEngineResponse = AiSalesResponse & {
  intent: SalesIntent;
  category?: string;
  products?: Product[];
};

export type SellerProfileContext = Pick<
  BusinessProfile,
  | "businessName"
  | "deliveryInfo"
  | "location"
  | "paymentInfo"
  | "guaranteeInfo"
  | "returnPolicy"
  | "deliveryEnabled"
  | "pickupEnabled"
  | "storeAddress"
  | "storeLocationLat"
  | "storeLocationLng"
  | "address"
  | "workingHours"
  | "estimatedDeliveryTime"
  | "baseDeliveryFee"
  | "freeDeliveryThreshold"
>;

export type CustomerContext = Pick<Customer, "id" | "phone" | "location">;
