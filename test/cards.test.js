const test = require('node:test');
const assert = require('node:assert');
const zlib = require('node:zlib');
const { parseCharacterCard, normalizeCard, extractPngTextChunks } = require('../src/cards');

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function buildPng(textChunks) {
  const parts = [PNG_SIGNATURE];
  for (const [keyword, value] of Object.entries(textChunks)) {
    const data = Buffer.concat([Buffer.from(keyword, 'latin1'), Buffer.from([0]), Buffer.from(value, 'latin1')]);
    parts.push(pngChunk('tEXt', data));
  }
  parts.push(pngChunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(parts);
}

const CARD = {
  spec: 'chara_card_v2',
  data: {
    name: 'Seraphine',
    description: 'Eine Vampirgräfin',
    personality: 'Stolz, einsam',
    scenario: 'Ein altes Schloss im Herbst',
    first_mes: 'Du betrittst den Saal.',
    mes_example: 'USER: Wer bist du?\nCHAR: Ich bin Seraphine.',
  },
};

test('parst JSON-Karten im V2-Format (data-Wrapper)', () => {
  const card = parseCharacterCard(JSON.stringify(CARD));
  assert.equal(card.name, 'Seraphine');
  assert.equal(card.description, 'Eine Vampirgräfin');
  assert.equal(card.greeting, 'Du betrittst den Saal.');
  assert.equal(card.exampleDialogue, 'USER: Wer bist du?\nCHAR: Ich bin Seraphine.');
});

test('parst flache JSON-Karten ohne Wrapper', () => {
  const card = parseCharacterCard(JSON.stringify({ name: 'Rook', greeting: 'Ah, Besuch!' }));
  assert.equal(card.name, 'Rook');
  assert.equal(card.greeting, 'Ah, Besuch!');
  assert.equal(card.scenario, '');
});

test('parst SillyTavern-PNG-Karten (tEXt "chara")', () => {
  const png = buildPng({ chara: Buffer.from(JSON.stringify(CARD)).toString('base64') });
  const card = parseCharacterCard(png);
  assert.equal(card.name, 'Seraphine');
  assert.equal(card.personality, 'Stolz, einsam');
});

test('liest iTXt-Chunks mit ccv3-Schlüssel und zlib-Kompression', () => {
  const payload = zlib.deflateSync(Buffer.from(JSON.stringify(CARD)));
  const keyword = Buffer.from('ccv3', 'latin1');
  const data = Buffer.concat([keyword, Buffer.from([0]), Buffer.from([1]), Buffer.from([0]), Buffer.from([0]), Buffer.from([0]), payload]);
  const texts = extractPngTextChunks(Buffer.concat([PNG_SIGNATURE, pngChunk('iTXt', data)]));
  assert.equal(texts.ccv3, JSON.stringify(CARD));
});

test('lehnt Karten ohne Namen oder ohne Nutzdaten ab', () => {
  assert.equal(normalizeCard({ data: { description: 'kein Name' } }), null);
  assert.equal(parseCharacterCard('kein json'), null);
  assert.equal(parseCharacterCard(buildPng({ other: 'aGk=' })), null);
});
