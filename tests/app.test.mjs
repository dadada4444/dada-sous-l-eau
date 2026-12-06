// Tests : lecture ZXU, lecture ZIP et statistiques. Lancer avec : node tests/app.test.mjs
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { parseZxu, keyValues, analyseProfile } from '../js/zxu.js';
import { unzip } from '../js/zip.js';
import { prepare, summary, byMonth, depthBins, trips, mapPoints, groupStats, countryOf } from '../js/stats.js';
import { fakeZxu } from './fixture.mjs';

let ok = 0;
const test = async (name, fn) => {
  await fn();
  ok++;
  console.log('✔', name);
};

await test('keyValues gère les crochets et les virgules', () => {
  assert.deepEqual(keyValues('GPS=[1.5,2],CITY=[A, B],MINTEMP=30.0'), { GPS: '1.5,2', CITY: 'A, B', MINTEMP: '30.0' });
});

await test('parseZxu lit les champs principaux', () => {
  const d = parseZxu(fakeZxu());
  assert.equal(d.id, '1_1_20250510093000_1');
  assert.equal(d.date, '2025-05-10T09:30');
  assert.equal(d.maxDepth, 18);
  assert.equal(d.duration, 39.5);
  assert.equal(d.avgDepth, 14.2);
  assert.equal(d.minTemp, 21.5);
  assert.equal(d.gas, 32);
  assert.deepEqual(d.gps, [43.2, 5.35]);
  assert.equal(d.country, 'France');
  assert.equal(d.locName, 'Calanque test');
  assert.equal(d.memo, "Belle vue 'ici");
  assert.equal(d.dayNo, 2);
  assert.equal(d.surfaceInterval, 75);
  assert.equal(d.deco, false);
  assert.ok(d.profile.t.length > 60);
  assert.equal(d.profile.temp[1], 21.5);
});

await test('palier de sécurité et remontée rapide détectés', () => {
  const d = parseZxu(fakeZxu());
  assert.ok(d.stopMin >= 3, `palier ${d.stopMin}`);
  assert.equal(d.fastAscents, 1); // 18 → 12 m en 30 s = 12 m/min
  const p = analyseProfile([0, 0.5, 1, 1.5], [10, 10, 9, 0]); // arrivée en surface ignorée
  assert.equal(p.fastAscents, 0);
});

await test('fichier invalide refusé', () => {
  assert.throws(() => parseZxu('n’importe quoi'));
});

await test('unzip lit un zip (stocké et compressé)', async () => {
  const files = [
    { name: 'a/a.zxu', data: Buffer.from(fakeZxu()), method: 8 },
    { name: 'b.txt', data: Buffer.from('hello'), method: 0 },
  ];
  const local = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const body = f.method === 8 ? zlib.deflateRawSync(f.data) : f.data;
    const name = Buffer.from(f.name);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0);
    h.writeUInt16LE(f.method, 8);
    h.writeUInt32LE(body.length, 18);
    h.writeUInt32LE(f.data.length, 22);
    h.writeUInt16LE(name.length, 26);
    local.push(h, name, body);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(f.method, 10);
    c.writeUInt32LE(body.length, 20);
    c.writeUInt32LE(f.data.length, 24);
    c.writeUInt16LE(name.length, 28);
    c.writeUInt32LE(offset, 42);
    central.push(c, name);
    offset += 30 + name.length + body.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  const zip = Buffer.concat([...local, cd, end]);
  const out = await unzip(zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength));
  assert.equal(out.length, 2);
  assert.equal(parseZxu(new TextDecoder().decode(out[0].data)).maxDepth, 18);
  assert.equal(new TextDecoder().decode(out[1].data), 'hello');
});

// Jeu de plongées fictives
const raw = [
  fakeZxu({ id: 'a', dt: '20250510093000', depth: 18 }),
  fakeZxu({ id: 'b', dt: '20250510140000', depth: 32, deco: 'Y' }),
  fakeZxu({ id: 'c', dt: '20250512093000', depth: 8, fo2: 21 }),
  fakeZxu({ id: 'd', dt: '20250720093000', depth: 42, gps: '[-8.5,115.2]', country: 'Indonesia', locname: 'Bali test' }),
  fakeZxu({ id: 'e', dt: '20250722093000', depth: 25, gps: '[0,0]', country: '', locname: 'Sans GPS' }),
].map(parseZxu);
const byId = Object.fromEntries(raw.map((d) => [d.id, d]));

await test('prepare trie, numérote et applique les corrections', () => {
  const list = prepare(byId, { c: { site: 'Mon site', country: 'Italie' } });
  assert.deepEqual(list.map((d) => d.n), [1, 2, 3, 4, 5]);
  assert.equal(list[2].site, 'Mon site');
  assert.equal(list[2].country, 'Italie');
  assert.equal(list[0].site, 'Calanque test');
});

await test('summary : chiffres clés', () => {
  const s = summary(prepare(byId), new Date('2025-07-25T12:00'));
  assert.equal(s.count, 5);
  assert.equal(s.totalMin, 5 * 39.5);
  assert.equal(s.deepest.id, 'd');
  assert.equal(s.diveDays, 4);
  assert.equal(s.busiestDay.count, 2);
  assert.equal(s.nitrox, 4);
  assert.equal(s.deco, 1);
  assert.equal(s.countries, 2);
  assert.equal(s.daysSinceLast, 3);
  assert.equal(s.trips, 2); // mai (France) + juillet (Indonésie ; la plongée sans pays est rattachée au séjour)
});

await test('byMonth inclut les mois vides', () => {
  const m = byMonth(prepare(byId));
  assert.deepEqual(m.map((x) => [x.key, x.count]), [['2025-05', 3], ['2025-06', 0], ['2025-07', 2]]);
});

await test('depthBins', () => {
  assert.deepEqual(depthBins(prepare(byId)).map((b) => b.count), [1, 1, 1, 1, 1]);
});

await test('trips : coupure par écart de jours et changement de pays', () => {
  const t = trips(prepare(byId));
  assert.deepEqual(t.map((x) => x.count), [3, 2]);
  assert.equal(t[1].country, 'Indonesia');
});

await test('mapPoints ignore les GPS absents ou à 0,0', () => {
  const p = mapPoints(prepare(byId));
  assert.equal(p.reduce((s, x) => s + x.count, 0), 4);
  assert.equal(p[0].count, 3);
});

await test('groupStats par pays', () => {
  const g = groupStats(prepare(byId), countryOf);
  assert.deepEqual(g.map((x) => [x.key, x.count]), [['France', 3], ['Indonesia', 1], ['Pays non renseigné', 1]]);
});

console.log(`\n${ok} tests réussis`);
