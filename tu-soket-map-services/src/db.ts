import type { Order } from "./types";

// --- Operaciones Hipotéticas de Base de Datos ---
// En una aplicación real, estas interactuarían con tu base de datos (Postgres, Mongo, etc.).

// Simulación de una base de datos en memoria
const orders: Order[] = [];

// 1. Guardar una nueva orden, marcada como NO VISTA
export const saveNewOrder = async (
  comercioId: string,
  localId: string,
  payload: any
): Promise<Order> => {
  const newOrder: Order = {
    id: Date.now().toString(), // ID único simple
    comercioId,
    localId,
    payload,
    seen: false,
  };
  orders.push(newOrder);
  console.log(`[DB] Orden guardada para C:${comercioId}, L:${localId}.`);
  return newOrder;
};

// 2. Obtener órdenes no vistas para un comercio/local
export const getUnseenOrders = async (
  comercioId: string,
  localId: string
): Promise<Order[]> => {
  return orders.filter(
    (order) =>
      order.comercioId === comercioId &&
      order.localId === localId &&
      !order.seen
  );
};

// 3. Marcar una orden específica como vista
export const markOrderAsSeen = async (orderId: string): Promise<void> => {
  const order = orders.find((o) => o.id === orderId);
  if (order) {
    order.seen = true;
    console.log(`[DB] Orden ${orderId} marcada como vista (ACK).`);
  }
};

// 4. Marcar un conjunto de órdenes como vistas (usado al enviar el backlog)
export const markOrdersAsSeenBatch = async (ordersToMark: Order[]): Promise<void> => {
  ordersToMark.forEach((orderToMark) => {
    const dbOrder = orders.find((o) => o.id === orderToMark.id);
    if (dbOrder) {
      dbOrder.seen = true;
    }
  });
  console.log(`[DB] ${ordersToMark.length} órdenes pendientes marcadas como vistas (ACK de Backlog).`);
};