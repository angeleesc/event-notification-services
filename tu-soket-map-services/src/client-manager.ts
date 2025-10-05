// --- Mapeo de Conexiones ---
// Mapa de 'comercioId-localId' -> 'socket.id'
const connectedClients = new Map<string, string>();

export const clientManager = {
  add: (clientKey: string, socketId: string) => {
    connectedClients.set(clientKey, socketId);
    console.log(`[Socket.IO] Cliente identificado: ${clientKey} -> ${socketId}`);
  },
  get: (clientKey: string): string | undefined => {
    return connectedClients.get(clientKey);
  },
  removeBySocketId: (socketId: string): void => {
    for (const [key, id] of connectedClients.entries()) {
      if (id === socketId) {
        connectedClients.delete(key);
        console.log(
          `[Socket.IO] Cliente ${key} removido del mapa de conectados.`
        );
        break;
      }
    }
  },
};