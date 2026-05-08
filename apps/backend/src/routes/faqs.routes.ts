import { Router } from "express";
import { faqInputSchema } from "@sellora/shared";
import { requireAuth, requireSeller } from "../middleware/auth";
import { prisma } from "../lib/prisma";
import { createAuditLog } from "../services/audit.service";

export const faqsRouter = Router();

faqsRouter.use(requireAuth, requireSeller);

faqsRouter.get("/", async (req, res) => {
  const items = await prisma.fAQ.findMany({
    where: { sellerId: req.auth!.sellerId },
    orderBy: { createdAt: "desc" },
  });
  return res.json(items);
});

faqsRouter.post("/", async (req, res, next) => {
  try {
    const sellerId = req.auth?.sellerId;
    if (!sellerId) {
      return res.status(403).json({ message: "Seller access required" });
    }

    const body = faqInputSchema.parse(req.body);
    const item = await prisma.fAQ.create({
      data: {
        ...body,
        seller: { connect: { id: sellerId } },
      },
    });

    await createAuditLog({
      actor: req.auth,
      action: "seller.faq_created",
      targetType: "faq",
      targetId: item.id,
      sellerId,
      metadata: { question: item.question },
      req,
    });

    return res.status(201).json(item);
  } catch (error) {
    return next(error);
  }
});

faqsRouter.put("/:id", async (req, res, next) => {
  try {
    const sellerId = req.auth?.sellerId;
    if (!sellerId) {
      return res.status(403).json({ message: "Seller access required" });
    }

    const body = faqInputSchema.parse(req.body);
    const existing = await prisma.fAQ.findFirst({
      where: { id: req.params.id, sellerId },
    });

    if (!existing) {
      return res.status(404).json({ message: "FAQ not found" });
    }

    const item = await prisma.fAQ.update({
      where: { id: req.params.id },
      data: body,
    });

    await createAuditLog({
      actor: req.auth,
      action: "seller.faq_updated",
      targetType: "faq",
      targetId: item.id,
      sellerId,
      metadata: { question: item.question },
      req,
    });

    return res.json(item);
  } catch (error) {
    return next(error);
  }
});

faqsRouter.delete("/:id", async (req, res) => {
  const sellerId = req.auth?.sellerId;
  if (!sellerId) {
    return res.status(403).json({ message: "Seller access required" });
  }

  const existing = await prisma.fAQ.findFirst({
    where: { id: req.params.id, sellerId },
  });

  if (!existing) {
    return res.status(404).json({ message: "FAQ not found" });
  }

  await prisma.fAQ.delete({
    where: { id: req.params.id },
  });

  await createAuditLog({
    actor: req.auth,
    action: "seller.faq_deleted",
    targetType: "faq",
    targetId: existing.id,
    sellerId,
    metadata: { question: existing.question },
    req,
  });

  return res.status(204).send();
});
