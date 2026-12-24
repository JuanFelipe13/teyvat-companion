import assert from 'node:assert/strict';
import { CHARACTERS } from '../src/logic.js';
import { TIERLIST, TIER_ROLES, TIER_SITES, TIER_USAGE, tierRows } from '../src/tierlist.js';
assert.ok(TIER_SITES.length >= 2);
assert.ok(TIERLIST.every((e) => e.votes.every((v) => v.site !== TIER_USAGE.site)), 'el uso no cuenta para el puesto');
assert.ok(TIERLIST.filter((e) => e.used).length > TIERLIST.length * 0.9, 'casi todos llevan su dato de uso');
assert.deepEqual(CHARACTERS.filter((c) => !TIERLIST.some((e) => e.id === c.id)).map((c) => c.id), [], 'todos los personajes salen');
assert.equal(new Set(TIERLIST.map((e) => e.key + e.role)).size, TIERLIST.length, 'sin repetidos en un papel');
assert.ok(TIERLIST.every((e) => e.tier && e.element && e.votes.length && e.score >= 0 && e.score <= 100));
let shown = 0;
for (const [role] of TIER_ROLES) {
  const all = tierRows(role).flatMap(([, l]) => l); shown += all.length;
  assert.ok(all.every((e, i) => !i || e.score <= all[i - 1].score), `${role} va de mejor a peor`);
  assert.ok(tierRows(role)[0][1].length <= all.length / 3, `${role}: SS es para pocos`);
}
assert.equal(shown, TIERLIST.length);
assert.deepEqual([...new Set(tierRows('support', ['bennett']).flatMap(([, l]) => l).map((e) => e.id))], ['bennett']);
console.log('tier list ok:', TIERLIST.length, 'puestos');
