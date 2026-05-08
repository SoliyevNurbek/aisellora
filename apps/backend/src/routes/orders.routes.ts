import { Router } from "express";
import { orderStatusUpdateSchema } from "@sellora/shared";
import { requireAuth, requirePasswordChangeCompleted } from "../middleware/auth";
import { listOrdersForActor, updateOrderForActor } from "../services/order.service";

export const ordersRouter = Router();

ordersRouter.use(requireAuth, requirePasswordChangeCompleted);

ordersRouter.get("/", async (req, res) => {
  const orders = await listOrdersForActor({
    sellerId: req.auth!.sellerId,
    role: req.auth!.role,
  });

  return res.json(orders);
});

ordersRouter.patch("/:id", async (req, res, next) => {
  try {
    const body = orderStatusUpdateSchema.parse(req.body);
    const order = await updateOrderForActor({
      sellerId: req.auth!.sellerId,
      role: req.auth!.role,
      orderId: req.params.id,
      status: body.status,
      estimatedDeliveryTime: body.estimatedDeliveryTime,
      actor: req.auth!,
    });

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    return res.json(order);
  } catch (error) {
    return next(error);
  }
});
