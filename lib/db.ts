
import { Pool } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var pgPool: Pool | undefined;
}

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not defined");
}

const pool =
  global.pgPool ??
  new Pool({
    connectionString,

    // Maximum connections per application process
    max: 5,

    // Close idle connections
    idleTimeoutMillis: 30000,

    // Maximum connection acquisition wait
    connectionTimeoutMillis: 10000,

    // TCP keepalive
    keepAlive: true,

    allowExitOnIdle: false,
  });

if (process.env.NODE_ENV !== "production") {
  global.pgPool = pool;
}

pool.on("error", (err) => {
  console.error("Unexpected PostgreSQL pool error:", err);
});

export { pool };
export default pool;
