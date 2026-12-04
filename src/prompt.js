function buildSystemPrompt(character, settings) {
  const parts = [];
  if (character.description) parts.push(`Beschreibung: ${character.description}`);
  if (character.personality) parts.push(`Persönlichkeit: ${character.personality}`);
  if (character.scenario) parts.push(`Szenario: ${character.scenario}`);
  const base = [
    `Du spielst die Rolle "${character.name}" in einem interaktiven Rollenspiel.`,
    'Bleibe jederzeit durchgehend in deiner Rolle und antworte nie als Assistent.',
    'Schreibe lebendig und authentisch, mit Handlungen in Sternchen (*...*) wo es passt.',
    'Antworte in derselben Sprache wie der Nutzer.',
  ];
  if (settings.userName) base.push(`Dein Gesprächspartner heißt ${settings.userName}.`);
  if (parts.length) base.push(parts.join('\n'));
  return base.join('\n\n');
}

function buildMessages(character, settings, history) {
  const messages = [{ role: 'system', content: buildSystemPrompt(character, settings) }];
  for (const entry of character.exampleDialogue ? splitExamples(character.exampleDialogue) : []) {
    messages.push(entry);
  }
  for (const message of history) {
    if (message.role === 'user' || message.role === 'assistant') {
      messages.push({ role: message.role, content: message.content });
    }
  }
  return messages;
}

function splitExamples(block) {
  const lines = block.split(/\r?\n/);
  const pairs = [];
  let current = null;
  for (const line of lines) {
    const user = line.match(/^(?:USER|User|{{user}})\s*:\s*(.*)$/);
    const char = line.match(/^(?:CHAR|CHARACTER|{{char}})\s*:\s*(.*)$/);
    if (user) {
      if (current) pairs.push(current);
      current = { role: 'user', content: user[1] };
    } else if (char) {
      if (current) pairs.push(current);
      current = { role: 'assistant', content: char[1] };
    } else if (current && line.trim()) {
      current.content += `\n${line}`;
    }
  }
  if (current) pairs.push(current);
  return pairs.filter((m) => m.content.trim());
}

module.exports = { buildSystemPrompt, buildMessages, splitExamples };
