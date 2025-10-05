import type { FastifyReply, FastifyRequest } from "fastify";



export default async function ordersRoutes(
  requert: FastifyRequest<{
    Body: {
      comercioId: string;
      localId: string;
      orderPayload: any;
    };
  }>,
  reply: FastifyReply
){



}