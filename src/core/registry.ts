// Entity Registry - Central registry of all entity schemas
// Equivalent to Hibernate's entity_get_info() / EntityManagerFactory metadata
// Generic version — no hardcoded schemas, use registerSchema() / registerSchemas()
// Author: Dr Hamid MADANI drmdh@msn.com
import type { EntitySchema } from './types.js';

/** Map of entity name -> EntitySchema */
const registry = new Map<string, EntitySchema>();

/** Map of collection name -> EntitySchema */
const collectionMap = new Map<string, EntitySchema>();

/**
 * Register a single entity schema into the registry.
 * Equivalent to Hibernate's @Entity annotation scanning.
 */
export function registerSchema(schema: EntitySchema): void {
  registry.set(schema.name, schema);
  collectionMap.set(schema.collection, schema);
}

/**
 * Register multiple entity schemas at once (batch registration).
 */
export function registerSchemas(schemas: EntitySchema[]): void {
  for (const schema of schemas) {
    registerSchema(schema);
  }
}

/**
 * Get an entity schema by entity name (e.g. 'Client', 'Ticket')
 * Throws if the entity is not registered.
 */
export function getSchema(entityName: string): EntitySchema {
  const schema = registry.get(entityName);
  if (!schema) {
    throw new Error(
      `Entity "${entityName}" is not registered. ` +
      `Available entities: ${Array.from(registry.keys()).join(', ')}`
    );
  }
  return schema;
}

/**
 * Get an entity schema by collection/table name (e.g. 'clients', 'tickets')
 */
export function getSchemaByCollection(collection: string): EntitySchema | undefined {
  return collectionMap.get(collection);
}

/**
 * Get all registered entity schemas
 */
export function getAllSchemas(): EntitySchema[] {
  return Array.from(registry.values());
}

/**
 * Get all entity names
 */
export function getEntityNames(): string[] {
  return Array.from(registry.keys());
}

/**
 * Check if an entity is registered
 */
export function hasSchema(entityName: string): boolean {
  return registry.has(entityName);
}

/**
 * Validate all schemas: check that relation targets exist in the registry.
 * Call this at application startup to catch configuration errors early.
 */
export function validateSchemas(): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  // ── `collection` : la table cible. C'est de LUI que les dialectes dérivent le nom de
  // table (`abstract-sql.dialect.ts` → `schema.collection`), PAS de `schema.name`.
  //
  // Absent, ou partagé par deux entités, il provoque une CORRUPTION SILENCIEUSE : toutes les
  // entités s'écrivent dans la même table, les colonnes fusionnent, et rien ne le signale.
  // Reproduit le 13/07/2026 : Ticket(12 lignes) + Counter(2) → les deux entités relisaient
  // 14 lignes chacune, contenus mélangés. Aucune erreur, aucun avertissement.
  //
  // Le validateur ne le voyait PAS. Il ne contrôlait que les cibles de relations — c'est-à-dire
  // le cas le moins dangereux (une relation cassée lève ; une table fusionnée, jamais).
  const parCollection = new Map<string, EntitySchema[]>();

  for (const schema of registry.values()) {
    if (!schema.collection || !String(schema.collection).trim()) {
      errors.push(
        `${schema.name} : « collection » manquante — les dialectes en dérivent le nom de table. ` +
        `Sans elle, TOUTES les entités s'écrivent dans la même table, en silence.`
      );
      continue;
    }

    // Une entité sans champ n'écrit rien : c'est presque toujours une faute de frappe.
    if (!schema.fields || Object.keys(schema.fields).length === 0) {
      errors.push(`${schema.name} : aucun champ déclaré (« fields » vide).`);
    }

    const groupe = parCollection.get(schema.collection) ?? [];
    groupe.push(schema);
    parCollection.set(schema.collection, groupe);
  }

  // ── Table partagée. ATTENTION : ce n'est PAS toujours une erreur.
  //
  // L'héritage à TABLE UNIQUE est une fonctionnalité supportée (`discriminator` /
  // `discriminatorValue`, façon Drupal `node._type`) : plusieurs entités cohabitent alors
  // légitimement dans une même table, distinguées par la valeur du discriminant.
  //
  // Ce qui est FAUTIF, c'est de partager une table SANS discriminant (fusion silencieuse), ou
  // AVEC un discriminant mal formé (valeur absente, ou deux entités portant la même valeur —
  // auquel cas elles se mélangent quand même, malgré le discriminant).
  for (const [collection, entites] of parCollection) {
    if (entites.length < 2) continue;

    const sansDiscriminant = entites.filter((e) => !e.discriminator);
    if (sansDiscriminant.length > 0) {
      errors.push(
        `collection « ${collection} » partagée par ${entites.map((e) => e.name).join(', ')} ` +
        `sans discriminant (${sansDiscriminant.map((e) => e.name).join(', ')}) — ` +
        `ces entités écriraient dans la MÊME table et se mélangeraient, en silence. ` +
        `Pour un héritage à table unique, déclarez « discriminator » et « discriminatorValue ».`
      );
      continue;
    }

    // Toutes ont un discriminant : il doit être le MÊME champ, et les valeurs DISTINCTES.
    const champs = new Set(entites.map((e) => e.discriminator));
    if (champs.size > 1) {
      errors.push(
        `collection « ${collection} » : discriminants incohérents (${[...champs].join(', ')}) — ` +
        `les entités d'une même table doivent se distinguer par le MÊME champ.`
      );
    }

    const valeurs = new Map<string, string[]>();
    for (const e of entites) {
      if (!e.discriminatorValue) {
        errors.push(
          `${e.name} : « discriminatorValue » manquante alors que « discriminator » est déclaré — ` +
          `l'entité serait indiscernable des autres dans la table « ${collection} ».`
        );
        continue;
      }
      const memes = valeurs.get(e.discriminatorValue) ?? [];
      memes.push(e.name);
      valeurs.set(e.discriminatorValue, memes);
    }
    for (const [valeur, noms] of valeurs) {
      if (noms.length > 1) {
        errors.push(
          `collection « ${collection} » : la valeur de discriminant « ${valeur} » est partagée par ` +
          `${noms.join(', ')} — elles se mélangeraient malgré le discriminant.`
        );
      }
    }
  }

  for (const schema of registry.values()) {
    // ── Relations : la cible doit exister (contrôle historique, conservé).
    // `relations` is optional in EntitySchema — skip schemas that don't declare
    // any (otherwise Object.entries(undefined) throws
    // "Cannot convert undefined or null to object").
    const relations = schema.relations ?? {};
    for (const [field, relation] of Object.entries(relations)) {
      if (!registry.has(relation.target)) {
        errors.push(
          `${schema.name}.${field} references unknown entity "${relation.target}"`
        );
      }
    }

    // ── Index : ils doivent porter sur des champs (ou relations) QUI EXISTENT. Un index sur un
    // champ mal orthographié est silencieusement inutile — la requête reste lente, sans un mot.
    const connus = new Set([
      ...Object.keys(schema.fields ?? {}),
      ...Object.keys(relations),
      'id', 'createdAt', 'updatedAt', 'deletedAt',
    ]);
    for (const index of schema.indexes ?? []) {
      // `fields` accepte DEUX formes : `['email']` ou `{ email: 'asc' }`. On normalise, sinon
      // le contrôle ne verrait qu'une des deux — et laisserait passer l'autre en silence.
      const champs = Array.isArray(index.fields)
        ? index.fields
        : Object.keys(index.fields ?? {});
      for (const champ of champs) {
        if (!connus.has(champ)) {
          errors.push(
            `${schema.name} : index sur le champ inconnu « ${champ} » — sans effet, et silencieux.`
          );
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Clear all registered schemas (useful for testing)
 */
export function clearRegistry(): void {
  registry.clear();
  collectionMap.clear();
}
