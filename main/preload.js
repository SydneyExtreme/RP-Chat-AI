const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rpchat', {
  listCharacters: () => ipcRenderer.invoke('characters:list'),
  getCharacter: (id) => ipcRenderer.invoke('characters:get', id),
  saveCharacter: (character) => ipcRenderer.invoke('characters:save', character),
  deleteCharacter: (id) => ipcRenderer.invoke('characters:delete', id),
  parseCard: (bytes) => ipcRenderer.invoke('cards:parse', bytes),
  listChats: (characterId) => ipcRenderer.invoke('chats:list', characterId),
  createChat: (characterId, title) => ipcRenderer.invoke('chats:create', characterId, title),
  getChat: (characterId, chatId) => ipcRenderer.invoke('chats:get', characterId, chatId),
  appendMessage: (characterId, chatId, message) => ipcRenderer.invoke('chats:append', characterId, chatId, message),
  renameChat: (characterId, chatId, title) => ipcRenderer.invoke('chats:rename', characterId, chatId, title),
  deleteChat: (characterId, chatId) => ipcRenderer.invoke('chats:delete', characterId, chatId),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
  listModels: () => ipcRenderer.invoke('llm:models'),
  sendChat: (payload) => ipcRenderer.invoke('llm:chat', payload),
  cancelChat: (chatId) => ipcRenderer.invoke('llm:cancel', chatId),
  onChunk: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('llm:chunk', listener);
    return () => ipcRenderer.removeListener('llm:chunk', listener);
  },
});
