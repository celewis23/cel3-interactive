import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { sqlStatements } from "./lib/sql-migrations.mjs";
if (!process.env.DATABASE_URL)
  throw new Error(
    "Set DATABASE_URL explicitly to the intended database. This command does not read .env.local.",
  );
const db = neon(process.env.DATABASE_URL);
const statements = sqlStatements(
  readFileSync(
    new URL("../db/migrations/023_app_hub.sql", import.meta.url),
    "utf8",
  ),
);
await db.transaction(statements.map((statement) => db.query(statement)));
console.log("Applied App Hub migration transactionally.");
