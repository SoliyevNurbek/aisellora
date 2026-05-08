import { prisma } from "../lib/prisma";

export async function getDashboardMetrics(sellerId: string) {
  const [totalLeads, hotLeads, orders, conversations] = await Promise.all([
    prisma.lead.count({ where: { sellerId } }),
    prisma.lead.count({ where: { sellerId, status: "hot" } }),
    prisma.order.count({ where: { sellerId } }),
    prisma.conversation.count({ where: { sellerId } }),
  ]);

  const conversionEstimate = totalLeads === 0 ? 0 : Math.round((orders / totalLeads) * 100);

  return {
    totalLeads,
    hotLeads,
    orders,
    conversations,
    conversionEstimate,
  };
}
