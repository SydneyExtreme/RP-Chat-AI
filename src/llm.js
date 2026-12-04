async function streamChat({ baseUrl, apiKey, model, messages, temperature, maxTokens, signal, onToken }) {
  const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const response = await fetch(url, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    body: JSON.stringify({
      model: model || 'local-model',
      messages,
      temperature: Number(temperature) || 0.8,
      max_tokens: Number(maxTokens) || 512,
      stream: true,
    }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`LLM-Server ${response.status}: ${detail.slice(0, 300) || response.statusText}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n');
    buffer = events.pop();
    for (const event of events) {
      const line = event.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') continue;
      let json;
      try {
        json = JSON.parse(payload);
      } catch {
        continue;
      }
      const delta = json.choices?.[0]?.delta?.content ?? json.choices?.[0]?.text ?? '';
      if (delta) {
        full += delta;
        onToken(delta);
      }
    }
  }
  return full;
}

async function listModels({ baseUrl, apiKey }) {
  const url = `${baseUrl.replace(/\/+$/, '')}/models`;
  const response = await fetch(url, {
    headers: { ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}) },
  });
  if (!response.ok) throw new Error(`LLM-Server ${response.status}: ${response.statusText}`);
  const json = await response.json();
  return (json.data || []).map((m) => m.id);
}

module.exports = { streamChat, listModels };
