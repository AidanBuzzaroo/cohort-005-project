import type { BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import type * as schema from "~/db/schema";

/** The database every function here reads and writes. Entry points pass it in. */
export type Db = BetterSQLite3Database<typeof schema>;
