import { Server as IOServer } from "socket.io";

// --- Extensión de Tipos para Fastify ---


export interface Order {
  id: string;
  comercioId: string;
  localId: string;
  payload: any;
  seen: boolean; // Indica si el cliente ya recibió y acusó recibo de la orden
}