const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('node:path');
const { Store } = require('../src/store');
const { parseCharacterCard } = require('../src/cards');
const { buildMessages } = require('../src/prompt');
const { streamChat, listModels } = require('../src/llm');
const { DEFAULT_SETTINGS, SEED_CHARACTERS } = require('../src/defaults');

const dataDir = process.env.RP_CHAT_DATA_DIR || path.join(app.getPath('userData'), 'rp-chat-ai');
const store = new Store(dataDir);
const streams = new Map();

function seedDefaults() {
  if (store.listCharacters().length === 0) {
    for (const character of SEED_CHARACTERS) store.saveCharacter(character);
  }
  if (!store.getSettings()) store.saveSettings(DEFAULT_SETTINGS);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 900,
    minHeight: 600,
    title: 'RP Chat AI',
    backgroundColor: '#16161f',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
}

function registerIpc() {
  ipcMain.handle('characters:list', () => store.listCharacters());
  ipcMain.handle('characters:get', (_e, id) => store.getCharacter(id));
  ipcMain.handle('characters:save', (_e, character) => store.saveCharacter(character));
  ipcMain.handle('characters:delete', (_e, id) => store.deleteCharacter(id));
  ipcMain.handle('cards:parse', (_e, bytes) => {
    const card = parseCharacterCard(Buffer.from(bytes));
    if (!card) throw new Error('Unbekanntes Kartenformat');
    return card;
  });
  ipcMain.handle('chats:list', (_e, characterId) => store.listChats(characterId));
  ipcMain.handle('chats:create', (_e, characterId, title) => store.createChat(characterId, title));
  ipcMain.handle('chats:get', (_e, characterId, chatId) => store.getChat(characterId, chatId));
  ipcMain.handle('chats:append', (_e, characterId, chatId, message) => store.appendMessage(characterId, chatId, message));
  ipcMain.handle('chats:rename', (_e, characterId, chatId, title) => store.renameChat(characterId, chatId, title));
  ipcMain.handle('chats:delete', (_e, characterId, chatId) => store.deleteChat(characterId, chatId));
  ipcMain.handle('settings:get', () => store.getSettings() || DEFAULT_SETTINGS);
  ipcMain.handle('settings:save', (_e, settings) => store.saveSettings({ ...DEFAULT_SETTINGS, ...settings }));
  ipcMain.handle('llm:models', async () => {
    const settings = store.getSettings() || DEFAULT_SETTINGS;
    return listModels(settings);
  });
  ipcMain.handle('llm:chat', async (event, { characterId, chatId }) => {
    const character = store.getCharacter(characterId);
    const chat = store.getChat(characterId, chatId);
    if (!character || !chat) throw new Error('Charakter oder Chat nicht gefunden');
    const settings = { ...DEFAULT_SETTINGS, ...store.getSettings() };
    const messages = buildMessages(character, settings, chat.messages);
    const controller = new AbortController();
    streams.set(chatId, controller);
    let full = '';
    try {
      await streamChat({
        ...settings,
        messages,
        signal: controller.signal,
        onToken: (token) => {
          full += token;
          event.sender.send('llm:chunk', { chatId, token });
        },
      });
      return full;
    } finally {
      streams.delete(chatId);
    }
  });
  ipcMain.handle('llm:cancel', (_e, chatId) => {
    const controller = streams.get(chatId);
    if (controller) controller.abort();
  });
}

app.whenReady().then(() => {
  seedDefaults();
  registerIpc();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
