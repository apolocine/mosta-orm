/**
 * @mostajs/orm/dialects — surface publique des dialectes SQL (depuis 2.11.0).
 *
 * Expose la base `AbstractSqlDialect`, les classes concrètes (pour héritage) et
 * `createDialect(type)` : une fabrique SANS connexion qui réutilise le registre
 * de chargeurs (mirroir de DIALECT_LOADERS, dynamique/paresseux — aucun driver
 * chargé à l'import). Destiné aux outils (lint, diff, doc) qui veulent réutiliser
 * la génération DDL exacte d'un dialecte (`generateCreateTable`/`generateIndexes`,
 * publiques depuis 2.11.0) sans ouvrir de base.
 *
 * @author Dr Hamid MADANI <drmdh@msn.com>
 * @license AGPL-3.0-or-later
 */
import type { DialectType, IDialect } from "../core/types.js";
import { AbstractSqlDialect } from "./abstract-sql.dialect.js";

export { AbstractSqlDialect } from "./abstract-sql.dialect.js";
export { PostgresDialect } from "./postgres.dialect.js";
export { MySQLDialect } from "./mysql.dialect.js";
export { SQLiteDialect } from "./sqlite.dialect.js";
export { MSSQLDialect } from "./mssql.dialect.js";
export { DuckDBDialect } from "./duckdb.dialect.js";
export { FirebirdDialect } from "./firebird.dialect.js";
export { ClickHouseDialect } from "./clickhouse.dialect.js";

/** Dialectes SQL supportés par la fabrique sans connexion (registre, pas de switch). */
const SQL_DIALECT_LOADERS: Partial<Record<DialectType, () => Promise<{ createDialect: () => IDialect }>>> = {
  postgres: () => import("./postgres.dialect.js"),
  pglite: () => import("./pglite.dialect.js"),
  cockroachdb: () => import("./cockroachdb.dialect.js"),
  mysql: () => import("./mysql.dialect.js"),
  mariadb: () => import("./mariadb.dialect.js"),
  sqlite: () => import("./sqlite.dialect.js"),
  sqljs: () => import("./sqljs.dialect.js"),
  mssql: () => import("./mssql.dialect.js"),
  sybase: () => import("./sybase.dialect.js"),
  oracle: () => import("./oracle.dialect.js"),
  db2: () => import("./db2.dialect.js"),
  hana: () => import("./hana.dialect.js"),
  hsqldb: () => import("./hsqldb.dialect.js"),
  spanner: () => import("./spanner.dialect.js"),
  duckdb: () => import("./duckdb.dialect.js"),
  firebird: () => import("./firebird.dialect.js"),
  clickhouse: () => import("./clickhouse.dialect.js"),
};

/** Liste des dialectes SQL exposés par {@link createDialect}. */
export function listSqlDialects(): DialectType[] {
  return Object.keys(SQL_DIALECT_LOADERS) as DialectType[];
}

/**
 * Instancie un dialecte SQL SANS connexion (le driver n'est chargé qu'au connect).
 * Lève pour un dialecte non-SQL ou inconnu.
 */
export async function createDialect(type: DialectType): Promise<AbstractSqlDialect> {
  const loader = SQL_DIALECT_LOADERS[type];
  if (!loader) {
    throw new Error(`@mostajs/orm/dialects: dialecte SQL non supporté "${type}" (SQL: ${listSqlDialects().join(", ")})`);
  }
  const mod = await loader();
  // Tous les dialectes SQL étendent AbstractSqlDialect (méthodes DDL publiques).
  return mod.createDialect() as unknown as AbstractSqlDialect;
}
