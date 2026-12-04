const zlib = require('node:zlib');

function extractPngTextChunks(buffer) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(signature)) return {};
  const texts = {};
  let offset = 8;
  while (offset + 8 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (type === 'tEXt') {
      const zero = data.indexOf(0);
      if (zero > 0) texts[data.toString('latin1', 0, zero)] = data.toString('latin1', zero + 1);
    } else if (type === 'iTXt') {
      const parsed = parseITXt(data);
      if (parsed) texts[parsed.keyword] = parsed.value;
    }
    if (type === 'IEND') break;
    offset += 8 + length + 4;
  }
  return texts;
}

function parseITXt(data) {
  let pos = data.indexOf(0);
  if (pos <= 0) return null;
  const keyword = data.toString('latin1', 0, pos);
  const compressionFlag = data[pos + 1];
  pos += 3;
  for (let i = 0; i < 2; i += 1) pos = data.indexOf(0, pos) + 1;
  if (pos <= 0) return null;
  let value = data.subarray(pos);
  if (compressionFlag === 1) value = zlib.inflateSync(value);
  return { keyword, value: value.toString('utf8') };
}

function normalizeCard(raw) {
  const data = raw && typeof raw === 'object' && raw.data && typeof raw.data === 'object' ? raw.data : raw;
  if (!data || typeof data !== 'object') return null;
  const name = typeof data.name === 'string' ? data.name.trim() : '';
  if (!name) return null;
  return {
    name,
    description: text(data.description),
    personality: text(data.personality),
    scenario: text(data.scenario),
    greeting: text(data.first_mes ?? data.greeting),
    exampleDialogue: text(data.mes_example ?? data.exampleDialogue),
  };
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function parseCharacterCard(input) {
  let raw = null;
  try {
    if (Buffer.isBuffer(input) && input[0] === 0x89) {
      const texts = extractPngTextChunks(input);
      const payload = texts.ccv3 || texts.chara;
      if (!payload) return null;
      raw = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'));
    } else {
      const content = Buffer.isBuffer(input) ? input.toString('utf8') : input;
      raw = JSON.parse(content);
    }
  } catch {
    return null;
  }
  return normalizeCard(raw);
}

module.exports = { parseCharacterCard, normalizeCard, extractPngTextChunks };
