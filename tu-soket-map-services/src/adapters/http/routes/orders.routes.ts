import { type FastifyInstance, type FastifyPluginOptions } from "fastify";

export default async function ordersRoutes(
  fastify: FastifyInstance,
  options: FastifyPluginOptions
) {
  fastify.route({
    url: "/nueva-orden",
    method: "POST",
    handler: async (request, reply) => {},
  });
}
