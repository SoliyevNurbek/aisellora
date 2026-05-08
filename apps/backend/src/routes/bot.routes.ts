import { Router } from "express";
import { inboundTelegramMessageSchema } from "../modules/conversations/conversation.schema";
import { saveLeadAndConversation } from "../services/lead.service";
import { ensureCustomer } from "../services/order.service";
import { processSalesMessage } from "../services/sales-engine/salesEngine";
import { getSellerContext } from "../services/sellerContext.service";

export const botRouter = Router();

botRouter.post("/inbound", async (req, res, next) => {
  try {
    const body = inboundTelegramMessageSchema.parse(req.body);
    const seller = await getSellerContext(body.sellerId);

    if (!seller.businessProfile) {
      return res.status(400).json({
        reply: "Seller profile is not configured yet.",
      });
    }

    const customer = await ensureCustomer({
      sellerId: body.sellerId,
      telegramUserId: body.telegramUserId,
      firstName: body.firstName,
      lastName: body.lastName,
      username: body.username,
      phone: body.phone,
      location: body.location,
    });
    const aiResponse = await processSalesMessage({
      seller: {
        id: seller.id,
        products: seller.products,
        faqs: seller.faqs,
        businessProfile: seller.businessProfile,
        botConfig: seller.botConfig,
      },
      customer,
      body,
    });

    await saveLeadAndConversation({
      sellerId: body.sellerId,
      telegramUserId: body.telegramUserId,
      firstName: body.firstName,
      lastName: body.lastName,
      username: body.username,
      phone: body.phone,
      location: body.location,
      customerMessage: body.message,
      aiResponse,
    });

    return res.json(aiResponse);
  } catch (error) {
    return next(error);
  }
});
