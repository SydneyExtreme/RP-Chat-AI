const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Store } = require('../src/store');

function tempStore() {
  return new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'rpchat-')));
}

test('speichert, listet und löscht Charaktere', () => {
  const store = tempStore();
  const saved = store.saveCharacter({ name: 'Elara', description: 'Magierin' });
  assert.ok(saved.id);
  assert.equal(store.listCharacters().length, 1);
  assert.equal(store.getCharacter(saved.id).name, 'Elara');

  store.saveCharacter({ ...saved, name: 'Elara II' });
  const updated = store.getCharacter(saved.id);
  assert.equal(updated.name, 'Elara II');
  assert.equal(updated.createdAt, saved.createdAt);

  store.deleteCharacter(saved.id);
  assert.equal(store.listCharacters().length, 0);
});

test('listet Charaktere alphabetisch', () => {
  const store = tempStore();
  store.saveCharacter({ name: 'Zora' });
  store.saveCharacter({ name: 'Anton' });
  assert.deepEqual(store.listCharacters().map((c) => c.name), ['Anton', 'Zora']);
});

test('erstellt Chats, hängt Nachrichten an und listet Metadaten ohne Nachrichten', () => {
  const store = tempStore();
  const character = store.saveCharacter({ name: 'Nova-7' });
  const chat = store.createChat(character.id, 'Erster Kontakt');
  store.appendMessage(character.id, chat.id, { role: 'user', content: 'Hallo' });
  store.appendMessage(character.id, chat.id, { role: 'assistant', content: 'Willkommen an Bord' });

  const full = store.getChat(character.id, chat.id);
  assert.equal(full.messages.length, 2);
  assert.equal(full.messages[1].content, 'Willkommen an Bord');
  assert.ok(full.messages[0].ts);

  const listed = store.listChats(character.id);
  assert.equal(listed.length, 1);
  assert.equal(listed[0].title, 'Erster Kontakt');
  assert.equal(listed[0].messages, undefined);

  store.renameChat(character.id, chat.id, 'Umbenannt');
  assert.equal(store.listChats(character.id)[0].title, 'Umbenannt');

  store.deleteChat(character.id, chat.id);
  assert.equal(store.listChats(character.id).length, 0);
});

test('löst Chat-Verlauf mit dem Charakter auf', () => {
  const store = tempStore();
  const a = store.saveCharacter({ name: 'A' });
  const b = store.saveCharacter({ name: 'B' });
  store.createChat(a.id);
  assert.equal(store.listChats(b.id).length, 0);
  store.deleteCharacter(a.id);
  assert.equal(store.listChats(a.id).length, 0);
});

test('Einstellungen werden persistiert und aktualisiert', () => {
  const store = tempStore();
  assert.equal(store.getSettings(), null);
  store.saveSettings({ baseUrl: 'http://localhost:8080/v1' });
  assert.equal(store.getSettings().baseUrl, 'http://localhost:8080/v1');
  store.saveSettings({ temperature: 1.1 });
  assert.equal(store.getSettings().temperature, 1.1);
});
