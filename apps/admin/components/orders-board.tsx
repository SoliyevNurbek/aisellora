"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { getToken } from "../lib/auth";
import { Button, Input, Panel } from "./ui/shell";

type OrderRow = {
  id: string;
  deliveryType: string;
  status: string;
  subtotal: string | number;
  deliveryFee: string | number;
  totalPrice: string | number;
  estimatedDeliveryTime?: string | null;
  pickupTime?: string | null;
  customer?: {
    firstName?: string | null;
    phone?: string | null;
  };
  seller?: {
    businessProfile?: {
      businessName?: string | null;
    } | null;
  };
  customerAddress?: string | null;
  products: Array<{ name: string; quantity: number }>;
  createdAt: string;
};

const statusOptions = ["new", "confirmed", "preparing", "delivering", "ready_for_pickup", "completed", "cancelled"];

export function OrdersBoard({ title }: { title: string }) {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [estimatedTime, setEstimatedTime] = useState<Record<string, string>>({});
  const [error, setError] = useState("");

  async function load() {
    const token = getToken();
    if (!token) {
      return;
    }

    try {
      setError("");
      const data = await apiFetch<OrderRow[]>("/orders", {}, token);
      setOrders(data);
      setEstimatedTime(
        Object.fromEntries(data.map((order) => [order.id, order.estimatedDeliveryTime ?? ""])),
      );
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load orders");
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function updateOrder(id: string, status: string) {
    const token = getToken();
    if (!token) {
      return;
    }

    try {
      setError("");
      await apiFetch(`/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          status,
          estimatedDeliveryTime: estimatedTime[id] || undefined,
        }),
      }, token);

      await load();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Failed to update order");
    }
  }

  return (
    <Panel>
      <h1 className="text-2xl font-semibold">{title}</h1>
      {error ? <p className="mt-3 text-sm text-red-300">{error}</p> : null}
      <div className="mt-6 space-y-4">
        {orders.map((order) => (
          <div key={order.id} className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
              <div className="space-y-2 text-sm">
                <p><span className="text-mist">Seller:</span> {order.seller?.businessProfile?.businessName ?? "-"}</p>
                <p><span className="text-mist">Customer:</span> {order.customer?.firstName ?? "-"} {order.customer?.phone ?? ""}</p>
                <p><span className="text-mist">Type:</span> {order.deliveryType}</p>
                <p><span className="text-mist">Address:</span> {order.customerAddress ?? "-"}</p>
                <p><span className="text-mist">Products:</span> {order.products.map((product) => `${product.name} x${product.quantity}`).join(", ")}</p>
                <p><span className="text-mist">Subtotal:</span> {String(order.subtotal)}</p>
                <p><span className="text-mist">Delivery fee:</span> {String(order.deliveryFee)}</p>
                <p><span className="text-mist">Total:</span> {String(order.totalPrice)}</p>
                <p><span className="text-mist">Pickup time:</span> {order.pickupTime ?? "-"}</p>
                <p><span className="text-mist">Created:</span> {new Date(order.createdAt).toLocaleString()}</p>
              </div>
              <div className="flex min-w-[240px] flex-col gap-3">
                <Input
                  placeholder="Estimated delivery time"
                  value={estimatedTime[order.id] ?? ""}
                  onChange={(event) =>
                    setEstimatedTime((current) => ({ ...current, [order.id]: event.target.value }))
                  }
                />
                <div className="grid grid-cols-2 gap-2">
                  {statusOptions.map((status) => (
                    <Button key={status} onClick={() => updateOrder(order.id, status)} className="w-full">
                      {status}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ))}
        {orders.length === 0 ? <p className="text-sm text-mist">No orders yet.</p> : null}
      </div>
    </Panel>
  );
}
