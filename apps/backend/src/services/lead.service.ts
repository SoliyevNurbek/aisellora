import { LeadStatus, Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { AiSalesResponse } from "@sellora/shared";

export async function saveLeadAndConversation(input: {
  sellerId: string;
  telegramUserId: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  phone?: string;
  location?: string;
  customerMessage: string;
  aiResponse: AiSalesResponse;
}) {
  const responseCategory = (input.aiResponse as AiSalesResponse & { category?: string }).category;
  const primaryProduct = input.aiResponse.recommended_products[0]
    ? await prisma.product.findFirst({
        where: {
          sellerId: input.sellerId,
          name: input.aiResponse.recommended_products[0],
        },
        select: { category: true },
      })
    : null;

  const customer = await prisma.customer.upsert({
    where: {
      sellerId_telegramUserId: {
        sellerId: input.sellerId,
        telegramUserId: input.telegramUserId,
      },
    },
    create: {
      sellerId: input.sellerId,
      telegramUserId: input.telegramUserId,
      firstName: input.firstName,
      lastName: input.lastName,
      username: input.username,
      phone: input.phone,
      location: input.location,
      lastMessageAt: new Date(),
      orderIntent: input.aiResponse.customer_intent === "order",
      interestCategory: primaryProduct?.category ?? responseCategory ?? null,
    },
    update: {
      firstName: input.firstName,
      lastName: input.lastName,
      username: input.username,
      phone: input.phone ?? undefined,
      location: input.location ?? undefined,
      lastMessageAt: new Date(),
      orderIntent: input.aiResponse.customer_intent === "order",
      interestCategory: primaryProduct?.category ?? responseCategory ?? undefined,
    },
  });

  const existingConversation = await prisma.conversation.findFirst({
    where: { sellerId: input.sellerId, customerId: customer.id },
    select: { id: true },
  });

  const conversation = existingConversation
    ? await prisma.conversation.update({
        where: { id: existingConversation.id },
        data: {
          summary: input.aiResponse.summary,
          lastMessage: input.customerMessage,
          messages: {
            create: [
              {
                role: "user",
                content: input.customerMessage,
              },
              {
                role: "assistant",
                content: input.aiResponse.reply,
                metadata: input.aiResponse as unknown as Prisma.InputJsonValue,
              },
            ],
          },
        },
      })
    : await prisma.conversation.create({
        data: {
          sellerId: input.sellerId,
          customerId: customer.id,
          summary: input.aiResponse.summary,
          lastMessage: input.customerMessage,
          messages: {
            create: [
              {
                role: "user",
                content: input.customerMessage,
              },
              {
                role: "assistant",
                content: input.aiResponse.reply,
                metadata: input.aiResponse as unknown as Prisma.InputJsonValue,
              },
            ],
          },
        },
      });

  await prisma.lead.upsert({
    where: { customerId: customer.id },
    create: {
      sellerId: input.sellerId,
      customerId: customer.id,
      score: input.aiResponse.lead_score,
      status: input.aiResponse.lead_status as LeadStatus,
      intent: input.aiResponse.customer_intent,
      summary: input.aiResponse.summary,
      lastMessage: input.customerMessage,
      interestCategory: primaryProduct?.category ?? responseCategory,
      orderIntent: input.aiResponse.customer_intent === "order",
    },
    update: {
      score: input.aiResponse.lead_score,
      status: input.aiResponse.lead_status as LeadStatus,
      intent: input.aiResponse.customer_intent,
      summary: input.aiResponse.summary,
      lastMessage: input.customerMessage,
      interestCategory: primaryProduct?.category ?? responseCategory,
      orderIntent: input.aiResponse.customer_intent === "order",
    },
  });

  return { customer, conversation };
}
