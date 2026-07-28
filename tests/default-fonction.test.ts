// @mostajs/orm — un `default` FONCTION doit être appelé. Author: Dr Hamid MADANI <drmdh@msn.com>
//
// POURQUOI CE TEST EXISTE : `prepareInsertData` poussait `field.default` tel quel vers le pilote.
// Pour un défaut littéral cela marchait ; pour une FONCTION, c'est la fonction elle-même qui
// partait — `JSON.stringify(fn)` rend `undefined`, et sql.js refusait la ligne avec « tried to
// bind a value of an unknown type », SANS dire quelle colonne.
//
// Or `default: () => []` n'est pas une coquetterie : c'est la seule façon correcte de donner un
// défaut MUTABLE, puisqu'un `default: []` littéral ferait partager le même objet par toutes les
// lignes. La convention est employée par deliberation, training et enroll-engine — le défaut y
// était donc silencieusement inutilisable, et ne se voyait qu'à la première écriture réelle.
import { describe, it, expect } from 'vitest';
import { createConnection, BaseRepository } from '../src/index.js';

const schema = (name: string, def: unknown) => ({
  name, collection: name.toLowerCase(), timestamps: true,
  fields: { a: { type: 'string' }, liste: { type: 'json', default: def } },
  relations: {}, indexes: [],
}) as any;

describe('default fonction', () => {
  it('appelle un défaut fonction, et isole chaque ligne', async () => {
    const Fonc = schema('DefFonc', () => []);
    const Litt = schema('DefLitt', []);
    const conn = await createConnection({ dialect: 'sqljs', uri: ':memory:', schemaStrategy: 'update' } as any, [Fonc, Litt]);

    const rf = new BaseRepository(Fonc, conn);
    const ligne = await rf.create({ a: 'x' });
    expect(ligne.liste).toEqual([]);          // avant le correctif : la ligne était REFUSÉE

    const rl = new BaseRepository(Litt, conn);
    expect((await rl.create({ a: 'x' })).liste).toEqual([]);   // le littéral continue de marcher

    // Le point de la fonction : deux lignes ne partagent PAS le même tableau.
    const a = await rf.create({ a: '1' });
    const b = await rf.create({ a: '2' });
    await rf.update(a.id, { liste: ['pollution'] });
    expect((await rf.findById(b.id))!.liste).toEqual([]);
  });
});
