import { Router } from "express";
import { requireAuth, requireSeller } from "../middleware/auth";
import { prisma } from "../lib/prisma";

export const conversationsRouter = Router();

conversationsRouter.use(requireAuth, requireSeller);

conversationsRouter.get("/", async (req, res) => {
  const conversations = await prisma.conversation.findMany({
    where: { sellerId: req.auth!.sellerId },
    include: {
      customer: true,
      messages: {
        orderBy: { createdAt: "asc" },
        take: 20,
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return res.json(conversations);
});
