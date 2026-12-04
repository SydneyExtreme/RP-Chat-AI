const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

class Store {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.charactersDir = path.join(dataDir, 'characters');
    this.chatsDir = path.join(dataDir, 'chats');
    fs.mkdirSync(this.charactersDir, { recursive: true });
    fs.mkdirSync(this.chatsDir, { recursive: true });
  }

  newId() {
    return crypto.randomUUID();
  }

  readJson(file, fallback) {
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      return fallback;
    }
  }

  writeJson(file, value) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
    fs.renameSync(tmp, file);
  }

  listCharacters() {
    const files = fs.readdirSync(this.charactersDir).filter((f) => f.endsWith('.json'));
    const characters = files.map((f) => this.readJson(path.join(this.charactersDir, f), null)).filter(Boolean);
    characters.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'de'));
    return characters;
  }

  getCharacter(id) {
    return this.readJson(path.join(this.charactersDir, `${id}.json`), null);
  }

  saveCharacter(character) {
    const now = new Date().toISOString();
    const record = { ...character, id: character.id || this.newId(), createdAt: character.createdAt || now, updatedAt: now };
    this.writeJson(path.join(this.charactersDir, `${record.id}.json`), record);
    return record;
  }

  deleteCharacter(id) {
    fs.rmSync(path.join(this.charactersDir, `${id}.json`), { force: true });
    fs.rmSync(path.join(this.chatsDir, id), { recursive: true, force: true });
  }

  chatDir(characterId) {
    return path.join(this.chatsDir, characterId);
  }

  listChats(characterId) {
    const dir = this.chatDir(characterId);
    if (!fs.existsSync(dir)) return [];
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
    const chats = files.map((f) => this.readJson(path.join(dir, f), null)).filter(Boolean);
    chats.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    return chats.map(({ messages, ...meta }) => meta);
  }

  createChat(characterId, title) {
    const now = new Date().toISOString();
    const chat = {
      id: this.newId(),
      characterId,
      title: title || 'Neuer Chat',
      createdAt: now,
      updatedAt: now,
      messages: [],
    };
    this.writeJson(path.join(this.chatDir(characterId), `${chat.id}.json`), chat);
    const { messages, ...meta } = chat;
    return meta;
  }

  getChat(characterId, chatId) {
    return this.readJson(path.join(this.chatDir(characterId), `${chatId}.json`), null);
  }

  saveChat(chat) {
    chat.updatedAt = new Date().toISOString();
    this.writeJson(path.join(this.chatDir(chat.characterId), `${chat.id}.json`), chat);
    const { messages, ...meta } = chat;
    return meta;
  }

  appendMessage(characterId, chatId, message) {
    const chat = this.getChat(characterId, chatId);
    if (!chat) return null;
    chat.messages.push({ ...message, ts: new Date().toISOString() });
    this.saveChat(chat);
    return chat;
  }

  renameChat(characterId, chatId, title) {
    const chat = this.getChat(characterId, chatId);
    if (!chat) return null;
    chat.title = title;
    this.saveChat(chat);
    const { messages, ...meta } = chat;
    return meta;
  }

  deleteChat(characterId, chatId) {
    fs.rmSync(path.join(this.chatDir(characterId), `${chatId}.json`), { force: true });
  }

  getSettings() {
    return this.readJson(path.join(this.dataDir, 'settings.json'), null);
  }

  saveSettings(settings) {
    this.writeJson(path.join(this.dataDir, 'settings.json'), settings);
    return settings;
  }
}

module.exports = { Store };
