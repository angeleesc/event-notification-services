import fastify from "fastify";
import fastifyIO from "fastify-socket.io";
import { Server as IOServer } from "socket.io"

declare module "fastify" {
  interface FastifyInstance {
    io: IOServer;
  }
} 


const server = fastify();
server.register(fastifyIO);

server.get("/", (req, reply) => {
  server.io.emit("hello");
});

server.ready().then(() => {
  // we need to wait for the server to be ready, else `server.io` is undefined
  server.io.on("connection", (socket) => {
    // ...

    socket.on("seat", (arg)=>{

      console.log("nueva silla actualizada")
      socket.emit("seat-2")

    })
    console.log("nueva condicion")

  });
})

server.listen({ port: 5000 },()=>{
  console.log("servicdor funcionando xd")
});