import "dotenv/config";
import { defineConfig as ormConfig } from "@prisma/orm-postgres/config";
import { definePrismaConfig } from "prisma/config";

export default definePrismaConfig({
  orm: ormConfig({
    contract: "prisma/schema.prisma",
    db: {
      connection:
        process.env["DIRECT_URL"] ?? process.env["DATABASE_URL"] ?? "",
    },
    migrations: {
      dir: "prisma/migrations",
    },
  }),
});
