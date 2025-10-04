// import fastify from "fastify";
// import fastifyIO from "fastify-socket.io";
// import { Server as IOServer } from "socket.io";

// declare module "fastify" {
//   interface FastifyInstance {
//     io: IOServer;
//   }
// }

// const server = fastify();
// server.register(fastifyIO);

// server.get("/", (req, reply) => {
//   server.io.emit("hello");
// });

// server.ready().then(() => {
//   // we need to wait for the server to be ready, else `server.io` is undefined
//   server.io.on("connection", (socket) => {
//     // ...

//     console.log("nueva conexio XD");
//     console.log(socket.id);

//     socket.on("seat", (arg) => {

//       console.log("nueva silla actualizada");
//       console.log(arg)
//       console.log()
//       socket.emit("seat-rest");
//     });

//     socket.on("disconnect", (arg) => {
//       console.log("desconeectado", arg);
//     });
//   });
// });

// server.listen({ port: 5000 }, () => {
//   console.log("servicdor funcionando xd");
// });

import fastify from "fastify";
import fastifyIO from "fastify-socket.io";
import { Server as IOServer, Socket } from "socket.io";

// --- Extensión de Tipos para Fastify ---
declare module "fastify" {
  interface FastifyInstance {
    io: IOServer;
  }
}

// --- Operaciones Hipotéticas de Base de Datos ---
// En una aplicación real, estas interactuarían con tu base de datos (Postgres, Mongo, etc.).
interface Order {
  id: string;
  comercioId: string;
  localId: string;
  payload: any;
  seen: boolean; // Indica si el cliente ya recibió y acusó recibo de la orden
}

const db = {
  // Simulación de una base de datos en memoria
  orders: [] as Order[],

  // 1. Guardar una nueva orden, marcada como NO VISTA
  saveNewOrder: async (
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
    db.orders.push(newOrder);
    console.log(`[DB] Orden guardada para C:${comercioId}, L:${localId}.`);
    return newOrder;
  },

  // 2. Obtener órdenes no vistas para un comercio/local
  getUnseenOrders: async (
    comercioId: string,
    localId: string
  ): Promise<Order[]> => {
    return db.orders.filter(
      (order) =>
        order.comercioId === comercioId &&
        order.localId === localId &&
        !order.seen
    );
  },

  // 3. Marcar una orden específica como vista
  markOrderAsSeen: async (orderId: string): Promise<void> => {
    const order = db.orders.find((o) => o.id === orderId);
    if (order) {
      order.seen = true;
      console.log(`[DB] Orden ${orderId} marcada como vista (ACK).`);
    }
  },

  // 4. Marcar un conjunto de órdenes como vistas (usado al enviar el backlog)
  markOrdersAsSeenBatch: async (orders: Order[]): Promise<void> => {
    orders.forEach((order) => {
      const dbOrder = db.orders.find((o) => o.id === order.id);
      if (dbOrder) {
        dbOrder.seen = true;
      }
    });
    console.log(
      `[DB] ${orders.length} órdenes pendientes marcadas como vistas (ACK de Backlog).`
    );
  },
};

// --- Mapeo de Conexiones ---
// Mapa de 'comercioId-localId' -> 'socket.id'
const connectedClients = new Map<string, string>();

const server = fastify();
server.register(fastifyIO);

// -------------------------------------------------------------
//                   ENDPOINT POST /nueva-orden
// -------------------------------------------------------------
server.post("/nueva-orden", async (req, reply) => {
  // Se asume que el cuerpo de la petición incluye estos campos
  const { comercioId, localId, orderPayload } = req.body as {
    comercioId: string;
    localId: string;
    orderPayload: any; // Los datos de la orden que se deben entregar
  };

  if (!comercioId || !localId || !orderPayload) {
    return reply
      .status(400)
      .send({
        message:
          "Faltan parámetros requeridos: comercioId, localId o orderPayload.",
      });
  }

  // PASO 1: GUARDAR EN LA BASE DE DATOS (Asegurar la persistencia)
  const newOrder = await db.saveNewOrder(comercioId, localId, orderPayload);

  // PASO 2: VERIFICAR SI EL CLIENTE ESTÁ CONECTADO
  const clientKey = `${comercioId}-${localId}`;
  const socketId = connectedClients.get(clientKey);

  if (socketId) {
    // PASO 3: EMITIR EVENTO AL SOCKET ESPECÍFICO (Online Delivery)
    console.log(`[Socket.IO] Emitiendo 'nueva-orden' a socket ${socketId}`);

    // La función callback (el último argumento) es el ACUSE DE RECIBO
    server.io
      .to(socketId)
      .emit("nueva-orden", newOrder.payload, async (received: boolean) => {
        if (received) {
          // Si el cliente confirma haber recibido y procesado (ACK), marcamos como vista en DB
          await db.markOrderAsSeen(newOrder.id);
        } else {
          // En caso de fallo en la confirmación, queda como no vista (seen: false)
          console.warn(
            `[Socket.IO] Fallo al recibir ACK de la Orden ${newOrder.id}. Queda pendiente.`
          );
        }
      });
  } else {
    // Cliente desconectado. La orden ya está guardada en DB, se entregará al reconectar.
    console.log(
      `[Socket.IO] Cliente C:${comercioId}, L:${localId} está desconectado. Se entregará al conectar.`
    );
  }

  // Responder al tercero que la petición fue procesada (la entrega es asíncrona)
  return reply
    .status(200)
    .send({ message: "Orden procesada y en cola para la entrega." });
});
// -------------------------------------------------------------
//                   LÓGICA DE CONEXIÓN SOCKET.IO
// -------------------------------------------------------------

server.ready().then(() => {
  server.io.on("connection", (socket: Socket) => {
    console.log("Nueva conexión XD:", socket.id);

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
        // Mapear el ID del comercio/local con el ID del socket actual
        connectedClients.set(clientKey, socket.id);
        console.log(
          `[Socket.IO] Cliente identificado: ${clientKey} -> ${socket.id}`
        );

        // --- ENTREGA DE ÓRDENES PENDIENTES (BACKLOG) ---
        const unseenOrders = await db.getUnseenOrders(comercioId, localId);
        console.log("ordenes Xd")
        console.log(db.orders)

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
                // Si el cliente confirma el recibo de la lista completa
                await db.markOrdersAsSeenBatch(unseenOrders);
                console.log(
                  `[Socket.IO] Backlog de ${unseenOrders.length} órdenes fue confirmado y marcado como visto.`
                );
              } else {
                // Si falla el ACK, permanecen como no vistas para el próximo intento de conexión
                console.error(`[Socket.IO] Fallo al recibir ACK del Backlog.`);
              }
            }
          );
        }else{
          console.log("el usuario no tiene orne en cola")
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
      for (const [key, id] of connectedClients.entries()) {
        if (id === socket.id) {
          connectedClients.delete(key);
          console.log(
            `[Socket.IO] Cliente ${key} removido del mapa de conectados.`
          );
          break;
        }
      }
    });
  });
});

server.listen({ port: 5000 }, () => {
  console.log("Servidor funcionando xd en http://localhost:5000");
});
