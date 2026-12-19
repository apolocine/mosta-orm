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
import type { DialectType } from "../core/types.js";
import { AbstractSqlDialect } from "./abstract-sql.dialect.js";
export { AbstractSqlDialect } from "./abstract-sql.dialect.js";
export { PostgresDialect } from "./postgres.dialect.js";
export { MySQLDialect } from "./mysql.dialect.js";
export { SQLiteDialect } from "./sqlite.dialect.js";
export { MSSQLDialect } from "./mssql.dialect.js";
export { DuckDBDialect } from "./duckdb.dialect.js";
export { FirebirdDialect } from "./firebird.dialect.js";
export { ClickHouseDialect } from "./clickhouse.dialect.js";
/** Liste des dialectes SQL exposés par {@link createDialect}. */
export declare function listSqlDialects(): DialectType[];
/**
 * Instancie un dialecte SQL SANS connexion (le driver n'est chargé qu'au connect).
 * Lève pour un dialecte non-SQL ou inconnu.
 */
export declare function createDialect(type: DialectType): Promise<AbstractSqlDialect>;
