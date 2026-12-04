const state = {
  characters: [],
  activeCharacterId: null,
  chats: [],
  activeChatId: null,
  chat: null,
  settings: null,
  streaming: false,
  unsubscribeChunk: null,
};

const $ = (selector) => document.querySelector(selector);

const els = {
  characterList: $('#character-list'),
  chatListWrap: $('#chat-list-wrap'),
  chatList: $('#chat-list'),
  welcome: $('#welcome'),
  chatView: $('#chat-view'),
  chatCharacterName: $('#chat-character-name'),
  chatTitle: $('#chat-title'),
  messages: $('#messages'),
  input: $('#input'),
  btnSend: $('#btn-send'),
  btnStop: $('#btn-stop'),
  btnNewChat: $('#btn-new-chat'),
  btnNewCharacter: $('#btn-new-character'),
  btnImport: $('#btn-import'),
  fileImport: $('#file-import'),
  btnSettings: $('#btn-settings'),
  btnDeleteChat: $('#btn-delete-chat'),
  modalCharacter: $('#modal-character'),
  modalSettings: $('#modal-settings'),
  characterForm: $('#character-form'),
  characterModalTitle: $('#character-modal-title'),
  btnDeleteCharacter: $('#btn-delete-character'),
  settingsForm: $('#settings-form'),
  testResult: $('#test-result'),
};

function escapeHtml(value) {
  const div = document.createElement('div');
  div.textContent = value;
  return div.innerHTML;
}

async function refreshCharacters() {
  state.characters = await window.rpchat.listCharacters();
  els.characterList.innerHTML = '';
  for (const character of state.characters) {
    const item = document.createElement('div');
    item.className = `character-item${character.id === state.activeCharacterId ? ' active' : ''}`;
    const name = document.createElement('span');
    name.className = 'char-name';
    name.textContent = character.name;
    const desc = document.createElement('span');
    desc.className = 'char-desc';
    desc.textContent = character.description || character.personality || 'Keine Beschreibung';
    item.append(name, desc);
    item.addEventListener('click', () => selectCharacter(character.id));
    els.characterList.appendChild(item);
  }
}

async function selectCharacter(id) {
  state.activeCharacterId = id;
  state.activeChatId = null;
  state.chat = null;
  await refreshCharacters();
  const chats = await window.rpchat.listChats(id);
  state.chats = chats;
  renderChatList();
  els.chatListWrap.classList.remove('hidden');
  els.welcome.classList.add('hidden');
  els.chatView.classList.remove('hidden');
  const character = state.characters.find((c) => c.id === id);
  els.chatCharacterName.textContent = character ? character.name : '';
  els.chatTitle.textContent = '';
  els.btnDeleteChat.classList.add('hidden');
  els.messages.innerHTML = '';
  if (chats.length === 0) {
    await startNewChat();
  }
}

function renderChatList() {
  els.chatList.innerHTML = '';
  for (const chat of state.chats) {
    const item = document.createElement('div');
    item.className = `chat-item${chat.id === state.activeChatId ? ' active' : ''}`;
    const name = document.createElement('span');
    name.className = 'chat-name';
    name.textContent = chat.title;
    const del = document.createElement('button');
    del.className = 'chat-delete';
    del.textContent = '✕';
    del.title = 'Chat löschen';
    del.addEventListener('click', async (e) => {
      e.stopPropagation();
      await window.rpchat.deleteChat(state.activeCharacterId, chat.id);
      if (state.activeChatId === chat.id) {
        state.activeChatId = null;
        state.chat = null;
        els.messages.innerHTML = '';
        els.chatTitle.textContent = '';
        els.btnDeleteChat.classList.add('hidden');
      }
      state.chats = await window.rpchat.listChats(state.activeCharacterId);
      renderChatList();
    });
    item.append(name, del);
    item.addEventListener('click', () => openChat(chat.id));
    els.chatList.appendChild(item);
  }
}

async function startNewChat() {
  if (!state.activeCharacterId) return;
  const meta = await window.rpchat.createChat(state.activeCharacterId);
  const character = await window.rpchat.getCharacter(state.activeCharacterId);
  if (character && character.greeting) {
    await window.rpchat.appendMessage(state.activeCharacterId, meta.id, { role: 'assistant', content: character.greeting });
  }
  state.chats = await window.rpchat.listChats(state.activeCharacterId);
  renderChatList();
  await openChat(meta.id);
}

async function openChat(chatId) {
  const chat = await window.rpchat.getChat(state.activeCharacterId, chatId);
  if (!chat) return;
  state.activeChatId = chatId;
  state.chat = chat;
  renderChatList();
  els.chatTitle.textContent = chat.title;
  els.btnDeleteChat.classList.remove('hidden');
  els.messages.innerHTML = '';
  const character = state.characters.find((c) => c.id === state.activeCharacterId);
  for (const message of chat.messages) {
    addMessageBubble(message.role, message.content, character ? character.name : 'Charakter');
  }
  els.messages.scrollTop = els.messages.scrollHeight;
}

function addMessageBubble(role, content, who) {
  const bubble = document.createElement('div');
  bubble.className = `message ${role}`;
  const label = document.createElement('span');
  label.className = 'who';
  label.textContent = role === 'user' ? (state.settings && state.settings.userName) || 'Du' : who;
  const body = document.createElement('span');
  body.innerHTML = escapeHtml(content);
  bubble.append(label, body);
  els.messages.appendChild(bubble);
  return body;
}

function setStreaming(active) {
  state.streaming = active;
  els.btnSend.classList.toggle('hidden', active);
  els.btnStop.classList.toggle('hidden', !active);
}

async function sendMessage() {
  const text = els.input.value.trim();
  if (!text || !state.chat || state.streaming) return;
  els.input.value = '';
  const character = state.characters.find((c) => c.id === state.activeCharacterId);
  addMessageBubble('user', text);
  els.messages.scrollTop = els.messages.scrollHeight;
  await window.rpchat.appendMessage(state.activeCharacterId, state.chat.id, { role: 'user', content: text });
  await startAssistantTurn(character);
}

async function startAssistantTurn(character) {
  const body = addMessageBubble('assistant', '', character.name);
  body.parentElement.classList.add('streaming');
  state.unsubscribeChunk = window.rpchat.onChunk(({ chatId, token }) => {
    if (chatId !== state.activeChatId) return;
    body.innerHTML = escapeHtml(body.textContent + token);
    els.messages.scrollTop = els.messages.scrollHeight;
  });
  setStreaming(true);
  try {
    const full = await window.rpchat.sendChat({ characterId: state.activeCharacterId, chatId: state.activeChatId });
    body.innerHTML = escapeHtml(full);
    await window.rpchat.appendMessage(state.activeCharacterId, state.chat.id, { role: 'assistant', content: full });
  } catch (error) {
    const banner = document.createElement('div');
    banner.className = 'error-banner';
    banner.textContent = `Fehler: ${error.message.includes('aborted') ? 'Abgebrochen' : error.message}`;
    els.messages.appendChild(banner);
  } finally {
    body.parentElement.classList.remove('streaming');
    setStreaming(false);
    if (state.unsubscribeChunk) {
      state.unsubscribeChunk();
      state.unsubscribeChunk = null;
    }
    els.messages.scrollTop = els.messages.scrollHeight;
  }
}

function openCharacterModal(character) {
  els.characterModalTitle.textContent = character ? 'Charakter bearbeiten' : 'Neuer Charakter';
  els.btnDeleteCharacter.classList.toggle('hidden', !character);
  $('#f-name').value = character ? character.name : '';
  $('#f-description').value = character ? character.description : '';
  $('#f-personality').value = character ? character.personality : '';
  $('#f-scenario').value = character ? character.scenario : '';
  $('#f-greeting').value = character ? character.greeting : '';
  $('#f-example').value = character ? character.exampleDialogue : '';
  els.characterForm.dataset.editId = character ? character.id : '';
  els.modalCharacter.classList.remove('hidden');
  $('#f-name').focus();
}

async function openSettingsModal() {
  state.settings = await window.rpchat.getSettings();
  $('#s-baseurl').value = state.settings.baseUrl;
  $('#s-apikey').value = state.settings.apiKey || '';
  $('#s-model').value = state.settings.model;
  $('#s-username').value = state.settings.userName || '';
  $('#s-temperature').value = state.settings.temperature;
  $('#s-maxtokens').value = state.settings.maxTokens;
  els.testResult.textContent = '';
  els.testResult.className = 'test-result';
  els.modalSettings.classList.remove('hidden');
}

els.btnNewCharacter.addEventListener('click', () => openCharacterModal(null));

els.btnImport.addEventListener('click', () => els.fileImport.click());

els.fileImport.addEventListener('change', async () => {
  const file = els.fileImport.files[0];
  els.fileImport.value = '';
  if (!file) return;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const card = await window.rpchat.parseCard(bytes);
    openCharacterModal(null);
    $('#f-name').value = card.name;
    $('#f-description').value = card.description;
    $('#f-personality').value = card.personality;
    $('#f-scenario').value = card.scenario;
    $('#f-greeting').value = card.greeting;
    $('#f-example').value = card.exampleDialogue;
  } catch (error) {
    alert(`Import fehlgeschlagen: ${error.message}`);
  }
});

els.characterForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const editId = els.characterForm.dataset.editId;
  const previous = editId ? await window.rpchat.getCharacter(editId) : null;
  const saved = await window.rpchat.saveCharacter({
    ...(previous || {}),
    id: editId || undefined,
    createdAt: previous ? previous.createdAt : undefined,
    name: $('#f-name').value.trim(),
    description: $('#f-description').value.trim(),
    personality: $('#f-personality').value.trim(),
    scenario: $('#f-scenario').value.trim(),
    greeting: $('#f-greeting').value.trim(),
    exampleDialogue: $('#f-example').value.trim(),
  });
  els.modalCharacter.classList.add('hidden');
  await refreshCharacters();
  if (!editId) await selectCharacter(saved.id);
});

els.btnDeleteCharacter.addEventListener('click', async () => {
  const editId = els.characterForm.dataset.editId;
  if (!editId || !confirm('Charakter und alle zugehörigen Chats wirklich löschen?')) return;
  els.modalCharacter.classList.add('hidden');
  await window.rpchat.deleteCharacter(editId);
  state.activeCharacterId = null;
  state.activeChatId = null;
  els.chatView.classList.add('hidden');
  els.chatListWrap.classList.add('hidden');
  els.welcome.classList.remove('hidden');
  await refreshCharacters();
});

els.btnSettings.addEventListener('click', openSettingsModal);

els.settingsForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  await window.rpchat.saveSettings({
    baseUrl: $('#s-baseurl').value.trim(),
    apiKey: $('#s-apikey').value,
    model: $('#s-model').value.trim() || 'local-model',
    userName: $('#s-username').value.trim(),
    temperature: Number($('#s-temperature').value) || 0.8,
    maxTokens: Number($('#s-maxtokens').value) || 512,
  });
  els.modalSettings.classList.add('hidden');
});

$('#btn-test').addEventListener('click', async () => {
  els.testResult.textContent = 'Verbinde…';
  els.testResult.className = 'test-result';
  try {
    await window.rpchat.saveSettings({
      baseUrl: $('#s-baseurl').value.trim(),
      apiKey: $('#s-apikey').value,
      model: $('#s-model').value.trim() || 'local-model',
      userName: $('#s-username').value.trim(),
      temperature: Number($('#s-temperature').value) || 0.8,
      maxTokens: Number($('#s-maxtokens').value) || 512,
    });
    const models = await window.rpchat.listModels();
    els.testResult.textContent = models.length ? `Verbindung OK – Modelle: ${models.join(', ')}` : 'Verbindung OK';
    els.testResult.classList.add('ok');
    if (models.length) $('#s-model').value = models[0];
  } catch (error) {
    els.testResult.textContent = `Fehlgeschlagen: ${error.message}`;
    els.testResult.classList.add('err');
  }
});

els.btnNewChat.addEventListener('click', startNewChat);

els.btnDeleteChat.addEventListener('click', async () => {
  if (!state.activeChatId || !confirm('Diesen Chat wirklich löschen?')) return;
  await window.rpchat.deleteChat(state.activeCharacterId, state.activeChatId);
  state.activeChatId = null;
  state.chat = null;
  els.messages.innerHTML = '';
  els.chatTitle.textContent = '';
  els.btnDeleteChat.classList.add('hidden');
  state.chats = await window.rpchat.listChats(state.activeCharacterId);
  renderChatList();
});

$('#composer').addEventListener('submit', (e) => {
  e.preventDefault();
  sendMessage();
});

els.btnStop.addEventListener('click', () => {
  if (state.activeChatId) window.rpchat.cancelChat(state.activeChatId);
});

els.input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => {
    els.modalCharacter.classList.add('hidden');
    els.modalSettings.classList.add('hidden');
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    els.modalCharacter.classList.add('hidden');
    els.modalSettings.classList.add('hidden');
  }
});

(async function init() {
  state.settings = await window.rpchat.getSettings();
  await refreshCharacters();
})();
