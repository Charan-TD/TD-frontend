import type { Order } from "../../orders/api/ordersApi";

/** Average customer ratings on delivered orders; unrated orders do not affect it. */
export function averageStationRating(orders: Order[]): number | null {
  const ratings = orders.flatMap((order) => {
    if (String(order.status ?? "").trim().toUpperCase() !== "DELIVERED" || order.rating == null || String(order.rating).trim() === "") return [];
    const value = Number(order.rating);
    return Number.isFinite(value) && value >= 1 && value <= 5 ? [value] : [];
  });
  return ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : null;
}
