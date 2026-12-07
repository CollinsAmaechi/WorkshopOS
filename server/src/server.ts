import "dotenv/config";
import app from "./app";
import { prisma } from "./config/database";

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  console.log(`WorkshopOS API running at http://localhost:${PORT}`);
});

const shutdown = async () => {
  console.log("Shutting down WorkshopOS API...");

  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
