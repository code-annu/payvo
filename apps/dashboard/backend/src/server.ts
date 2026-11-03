import { serverConfig } from "@payvo/config/server";
import app from "./app.js";

const server = app.listen(serverConfig.port, serverConfig.host, () => {
  console.info(
    `Dashboard API listening on http://${serverConfig.host}:${serverConfig.port}`,
  );
});

server.on("error", (error: NodeJS.ErrnoException) => {
  console.error("❌Failed to start dashboard API:", error.message);
  process.exitCode = 1;
});

const shutdown = (signal: NodeJS.Signals) => {
  console.info(`${signal} received; closing dashboard API`);
  server.close((error) => {
    if (error) {
      console.error("❌ Failed to close dashboard API cleanly:", error);
      process.exitCode = 1;
    }
  });
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
