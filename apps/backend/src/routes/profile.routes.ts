import { Router } from "express";
import { Prisma } from "@prisma/client";
import { requireAuth, requireSeller } from "../middleware/auth";
import { businessProfileSchema } from "../modules/business/business.schema";
import { prisma } from "../lib/prisma";
import { createAuditLog } from "../services/audit.service";

export const profileRouter = Router();

profileRouter.use(requireAuth, requireSeller);

profileRouter.get("/", async (req, res) => {
  const sellerId = req.auth?.sellerId;
  if (!sellerId) {
    return res.status(403).json({ message: "Seller access required" });
  }

  const profile = await prisma.seller.findUnique({
    where: { id: sellerId },
    select: {
      id: true,
      email: true,
      businessProfile: true,
      botConfig: true,
    },
  });

  return res.json(profile);
});

profileRouter.put("/", async (req, res, next) => {
  try {
    const body = businessProfileSchema.parse(req.body);
    const sellerId = req.auth?.sellerId;

    if (!sellerId) {
      return res.status(403).json({ message: "Seller access required" });
    }

    const [profile, botConfig] = await Promise.all([
      prisma.businessProfile.upsert({
        where: { sellerId },
        create: {
          seller: { connect: { id: sellerId } },
          businessName: body.businessName,
          businessCategory: body.businessCategory,
          phone: body.phone,
          address: body.address,
          workingHours: body.workingHours,
          deliveryInfo: body.deliveryInfo,
          paymentInfo: body.paymentInfo,
          guaranteeInfo: body.guaranteeInfo,
          returnPolicy: body.returnPolicy,
          location: body.location,
          salesTone: body.salesTone,
          discounts: body.discounts,
          deliveryEnabled: body.deliveryEnabled,
          pickupEnabled: body.pickupEnabled,
          storeAddress: body.storeAddress,
          storeLocationLat:
            body.storeLocationLat !== undefined ? new Prisma.Decimal(body.storeLocationLat) : null,
          storeLocationLng:
            body.storeLocationLng !== undefined ? new Prisma.Decimal(body.storeLocationLng) : null,
          deliveryZones: body.deliveryZones,
          baseDeliveryFee: new Prisma.Decimal(body.baseDeliveryFee),
          freeDeliveryThreshold:
            body.freeDeliveryThreshold !== undefined ? new Prisma.Decimal(body.freeDeliveryThreshold) : null,
          estimatedDeliveryTime: body.estimatedDeliveryTime,
          pickupPreparationTime: body.pickupPreparationTime,
        },
        update: {
          businessName: body.businessName,
          businessCategory: body.businessCategory,
          phone: body.phone,
          address: body.address,
          workingHours: body.workingHours,
          deliveryInfo: body.deliveryInfo,
          paymentInfo: body.paymentInfo,
          guaranteeInfo: body.guaranteeInfo,
          returnPolicy: body.returnPolicy,
          location: body.location,
          salesTone: body.salesTone,
          discounts: body.discounts,
          deliveryEnabled: body.deliveryEnabled,
          pickupEnabled: body.pickupEnabled,
          storeAddress: body.storeAddress,
          storeLocationLat:
            body.storeLocationLat !== undefined ? new Prisma.Decimal(body.storeLocationLat) : null,
          storeLocationLng:
            body.storeLocationLng !== undefined ? new Prisma.Decimal(body.storeLocationLng) : null,
          deliveryZones: body.deliveryZones,
          baseDeliveryFee: new Prisma.Decimal(body.baseDeliveryFee),
          freeDeliveryThreshold:
            body.freeDeliveryThreshold !== undefined ? new Prisma.Decimal(body.freeDeliveryThreshold) : null,
          estimatedDeliveryTime: body.estimatedDeliveryTime,
          pickupPreparationTime: body.pickupPreparationTime,
        },
      }),
      prisma.botConfig.upsert({
        where: { sellerId },
        create: {
          seller: { connect: { id: sellerId } },
          telegramBotToken: body.telegramBotToken,
          welcomeMessage: body.welcomeMessage,
        },
        update: {
          telegramBotToken: body.telegramBotToken,
          welcomeMessage: body.welcomeMessage,
        },
      }),
    ]);

    await createAuditLog({
      actor: req.auth,
      action: "seller.setup_updated",
      targetType: "business_profile",
      targetId: profile.id,
      sellerId,
      metadata: {
        businessName: profile.businessName,
        businessCategory: profile.businessCategory,
      },
      req,
    });

    return res.json({ profile, botConfig });
  } catch (error) {
    return next(error);
  }
});
