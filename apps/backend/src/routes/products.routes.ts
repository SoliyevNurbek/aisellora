import { Router } from "express";
import { productInputSchema } from "@sellora/shared";
import { requireAuth, requireSeller } from "../middleware/auth";
import { prisma } from "../lib/prisma";
import { createAuditLog } from "../services/audit.service";

export const productsRouter = Router();

productsRouter.use(requireAuth, requireSeller);

productsRouter.get("/", async (req, res) => {
  const items = await prisma.product.findMany({
    where: { sellerId: req.auth!.sellerId },
    orderBy: { createdAt: "desc" },
  });
  return res.json(items);
});

productsRouter.post("/", async (req, res, next) => {
  try {
    const sellerId = req.auth?.sellerId;
    if (!sellerId) {
      return res.status(403).json({ message: "Seller access required" });
    }

    const body = productInputSchema.parse(req.body);
    const item = await prisma.product.create({
      data: {
        ...body,
        seller: { connect: { id: sellerId } },
      },
    });

    await createAuditLog({
      actor: req.auth,
      action: "seller.product_created",
      targetType: "product",
      targetId: item.id,
      sellerId,
      metadata: { name: item.name, category: item.category },
      req,
    });

    return res.status(201).json(item);
  } catch (error) {
    return next(error);
  }
});

productsRouter.put("/:id", async (req, res, next) => {
  try {
    const sellerId = req.auth?.sellerId;
    if (!sellerId) {
      return res.status(403).json({ message: "Seller access required" });
    }

    const body = productInputSchema.parse(req.body);
    const existing = await prisma.product.findFirst({
      where: { id: req.params.id, sellerId },
    });

    if (!existing) {
      return res.status(404).json({ message: "Product not found" });
    }

    const item = await prisma.product.update({
      where: { id: req.params.id },
      data: body,
    });

    await createAuditLog({
      actor: req.auth,
      action: "seller.product_updated",
      targetType: "product",
      targetId: item.id,
      sellerId,
      metadata: { name: item.name, category: item.category },
      req,
    });

    return res.json(item);
  } catch (error) {
    return next(error);
  }
});

productsRouter.delete("/:id", async (req, res) => {
  const sellerId = req.auth?.sellerId;
  if (!sellerId) {
    return res.status(403).json({ message: "Seller access required" });
  }

  const existing = await prisma.product.findFirst({
    where: { id: req.params.id, sellerId },
  });

  if (!existing) {
    return res.status(404).json({ message: "Product not found" });
  }

  await prisma.product.delete({
    where: { id: req.params.id },
  });

  await createAuditLog({
    actor: req.auth,
    action: "seller.product_deleted",
    targetType: "product",
    targetId: existing.id,
    sellerId,
    metadata: { name: existing.name, category: existing.category },
    req,
  });

  return res.status(204).send();
});
