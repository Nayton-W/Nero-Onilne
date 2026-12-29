import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// One row (id = 1) holding the player's saved game as JSON.
export const gameState = sqliteTable("game_state", {
  id: integer("id").primaryKey(),
  state: text("state").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
