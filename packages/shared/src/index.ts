import { z } from "zod";

export const leadStatusSchema = z.enum(["cold", "warm", "hot", "ordered"]);
export const customerIntentSchema = z.enum([
  "product_search",
  "availability",
  "greeting",
  "random",
  "question",
  "comparison",
  "price_check",
  "delivery",
  "order",
  "complaint",
  "unknown",
]);

export const nextActionSchema = z.enum([
  "ask_question",
  "recommend_product",
  "close_sale",
  "collect_contact",
  "handoff_to_admin",
]);

export const aiSalesResponseSchema = z.object({
  reply: z.string().min(1),
  recommended_products: z.array(z.string()).default([]),
  lead_score: z.number().min(0).max(100),
  lead_status: leadStatusSchema,
  customer_intent: customerIntentSchema,
  next_action: nextActionSchema,
  summary: z.string().min(1),
});

export const productInputSchema = z.object({
  name: z.string().min(1),
  category: z.string().min(1),
  brand: z.string().optional(),
  color: z.string().optional(),
  size: z.string().optional(),
  price: z.number().nonnegative(),
  description: z.string().min(1),
  benefit: z.string().optional(),
  sellingPoints: z.array(z.string()).default([]),
  attributes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  stockStatus: z.enum(["in_stock", "low_stock", "out_of_stock"]),
  imageUrl: z.string().url().optional().or(z.literal("")).transform((value) => value || undefined),
  tags: z.array(z.string()).default([]),
  bestseller: z.boolean().default(false),
  discount: z.boolean().default(false),
});

export const faqInputSchema = z.object({
  question: z.string().min(1),
  answer: z.string().min(1),
  category: z.string().optional(),
});

export const deliveryTypeSchema = z.enum(["pickup", "delivery"]);
export const orderStatusSchema = z.enum([
  "new",
  "confirmed",
  "preparing",
  "delivering",
  "ready_for_pickup",
  "completed",
  "cancelled",
]);

export const sellerDeliverySettingsSchema = z.object({
  deliveryEnabled: z.boolean().default(true),
  pickupEnabled: z.boolean().default(true),
  storeAddress: z.string().optional(),
  storeLocationLat: z.number().optional(),
  storeLocationLng: z.number().optional(),
  deliveryZones: z.array(z.string()).default([]),
  baseDeliveryFee: z.number().nonnegative().default(0),
  freeDeliveryThreshold: z.number().nonnegative().optional(),
  estimatedDeliveryTime: z.string().optional(),
  pickupPreparationTime: z.string().optional(),
});

export const orderStatusUpdateSchema = z.object({
  status: orderStatusSchema,
  estimatedDeliveryTime: z.string().optional(),
});

export const orderProductSchema = z.object({
  name: z.string().min(1),
  price: z.number().nonnegative(),
  quantity: z.number().int().positive().default(1),
});

export const orderSummarySchema = z.object({
  id: z.string().min(1),
  deliveryType: deliveryTypeSchema,
  customerAddress: z.string().optional(),
  deliveryFee: z.number().nonnegative(),
  estimatedDeliveryTime: z.string().optional(),
  pickupTime: z.string().optional(),
  subtotal: z.number().nonnegative(),
  totalPrice: z.number().nonnegative(),
  status: orderStatusSchema,
  products: z.array(orderProductSchema),
});

export type AiSalesResponse = z.infer<typeof aiSalesResponseSchema>;
export type LeadStatus = z.infer<typeof leadStatusSchema>;
export type CustomerIntent = z.infer<typeof customerIntentSchema>;
export type DeliveryType = z.infer<typeof deliveryTypeSchema>;
export type OrderStatus = z.infer<typeof orderStatusSchema>;
