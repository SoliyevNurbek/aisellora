import { Router } from "express";
import { authRouter } from "./auth.routes";
import { profileRouter } from "./profile.routes";
import { productsRouter } from "./products.routes";
import { faqsRouter } from "./faqs.routes";
import { leadsRouter } from "./leads.routes";
import { conversationsRouter } from "./conversations.routes";
import { dashboardRouter } from "./dashboard.routes";
import { botRouter } from "./bot.routes";
import { ordersRouter } from "./orders.routes";
import { adminRouter } from "./admin.routes";

export const apiRouter = Router();

apiRouter.use("/auth", authRouter);
apiRouter.use("/profile", profileRouter);
apiRouter.use("/products", productsRouter);
apiRouter.use("/faqs", faqsRouter);
apiRouter.use("/leads", leadsRouter);
apiRouter.use("/conversations", conversationsRouter);
apiRouter.use("/dashboard", dashboardRouter);
apiRouter.use("/bot", botRouter);
apiRouter.use("/orders", ordersRouter);
apiRouter.use("/admin", adminRouter);
