const test = require('node:test');
const assert = require('node:assert');
const { buildSystemPrompt, buildMessages, splitExamples } = require('../src/prompt');

const character = {
  name: 'Elara',
  description: 'Eine wandernde Magierin',
  personality: 'Ruhig, neugierig',
  scenario: 'Ein Gasthaus am Abend',
  exampleDialogue: 'USER: Hallo?\nCHAR: *blickt auf* Guten Abend.',
};

test('baut Systemprompt aus allen Charakterfeldern', () => {
  const prompt = buildSystemPrompt(character, { userName: 'Alex' });
  assert.ok(prompt.includes('"Elara"'));
  assert.ok(prompt.includes('Beschreibung: Eine wandernde Magierin'));
  assert.ok(prompt.includes('Persönlichkeit: Ruhig, neugierig'));
  assert.ok(prompt.includes('Szenario: Ein Gasthaus am Abend'));
  assert.ok(prompt.includes('Alex'));
  assert.ok(prompt.includes('nie als Assistent'));
});

test('Systemprompt funktioniert auch mit leerem Charakter', () => {
  const prompt = buildSystemPrompt({ name: 'X' }, {});
  assert.ok(prompt.includes('"X"'));
});

test('buildMessages setzt Systemprompt, Beispiele und Verlauf zusammen', () => {
  const history = [
    { role: 'user', content: 'Wer bist du?' },
    { role: 'assistant', content: 'Ich bin Elara.' },
  ];
  const messages = buildMessages(character, { userName: '' }, history);
  assert.equal(messages[0].role, 'system');
  assert.deepEqual(messages.slice(1), [
    { role: 'user', content: 'Hallo?' },
    { role: 'assistant', content: '*blickt auf* Guten Abend.' },
    { role: 'user', content: 'Wer bist du?' },
    { role: 'assistant', content: 'Ich bin Elara.' },
  ]);
});

test('buildMessages überspringt System-Rollen im Verlauf', () => {
  const messages = buildMessages({ name: 'X' }, {}, [{ role: 'system', content: 'hack' }, { role: 'user', content: 'hi' }]);
  assert.equal(messages.length, 2);
  assert.equal(messages[0].role, 'system');
});

test('splitExamples erkennt verschiedene Schreibweisen', () => {
  const pairs = splitExamples('{{user}}: Moin\n{{char}}: Moin zurück!\nZusatzzeile');
  assert.equal(pairs.length, 2);
  assert.equal(pairs[0].role, 'user');
  assert.equal(pairs[1].content, 'Moin zurück!\nZusatzzeile');
});
