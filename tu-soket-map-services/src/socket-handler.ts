import { Server as IOServer, Socket } from "socket.io";
import * as db from "./db";
import { clientManager } from "./client-manager";

export function initializeSocketHandler(io: IOServer) {
  io.on("connection", (socket: Socket) => {
    console.log("Nueva conexión:", socket.id);

    // El cliente debe identificarse inmediatamente al conectarse
    socket.on(
      "identify",
      async ({
        comercioId,
        localId,
      }: {
        comercioId: string;
        localId: string;
      }) => {
        if (!comercioId || !localId) {
          console.error(
            `[Socket.IO] Cliente ${socket.id} falló al enviar identificación.`
          );
          socket.disconnect(true);
          return;
        }

        const clientKey = `${comercioId}-${localId}`;
        clientManager.add(clientKey, socket.id);

        // --- ENTREGA DE ÓRDENES PENDIENTES (BACKLOG) ---
        const unseenOrders = await db.getUnseenOrders(comercioId, localId);

        if (unseenOrders.length > 0) {
          console.log(
            `[Socket.IO] Cliente ${clientKey} tenía ${unseenOrders.length} órdenes no vistas. Enviando Backlog.`
          );

          // Se envían todas las órdenes no vistas
          socket.emit(
            "backlog-orders",
            unseenOrders.map((order) => order.payload),
            async (received: boolean) => {
              if (received) {
                await db.markOrdersAsSeenBatch(unseenOrders);
                console.log(
                  `[Socket.IO] Backlog de ${unseenOrders.length} órdenes fue confirmado y marcado como visto.`
                );
              } else {
                console.error(`[Socket.IO] Fallo al recibir ACK del Backlog.`);
              }
            }
          );
        } else {
          console.log(`[Socket.IO] Cliente ${clientKey} no tiene órdenes en cola.`);
        }

        // ... Sus demás manejadores de eventos ...
        socket.on("seat", (arg) => {
          console.log("nueva silla actualizada:", arg);
          socket.emit("seat-rest");
        });
      }
    );

    socket.on("disconnect", (reason: string) => {
      console.log(`Desconectado: ${socket.id}, Razón: ${reason}`);
      // Remover el cliente del mapa al desconectarse
      clientManager.removeBySocketId(socket.id);
    });
  });
}