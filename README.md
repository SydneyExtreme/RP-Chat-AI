# RP Chat AI

Ein **lokal betriebener KI-Charakter-Chat** für Roleplay – als Desktop-App (Electron).
Alle Daten (Charaktere, Chat-Verläufe, Einstellungen) bleiben ausschließlich auf deinem Rechner.

## Funktionen

- **Mehrere Charaktere** mit Name, Beschreibung, Persönlichkeit, Szenario, Begrüßung und Beispieldialog
- **Vier vorgefertigte Beispielcharaktere** (Elara, Nova-7, Detektiv Weber, Mira) werden beim ersten Start angelegt
- **Charakterkarten importieren**: SillyTavern-Karten im JSON-Format (V1/V2/V3) oder eingebettet in PNG (`chara`/`ccv3`)
- **Chat-Verlauf speichern**: mehrere Chats pro Charakter, dauerhaft als JSON-Dateien
- **Streaming-Antworten** mit Stopp-Funktion
- **Verbindungstest** und Modellabfrage direkt in den Einstellungen

## Voraussetzung: lokales Sprachmodell

Die App spricht jede **OpenAI-kompatible Chat-Completions-API auf localhost**, u. a.:

### Unsloth (empfohlen)
[Unsloth](https://github.com/unslothai/unsloth) stellt geladene Modelle (inkl. GGUF) über llama-server als OpenAI-kompatible API bereit:

```bash
curl -fsSL https://unsloth.ai/install.sh | sh
unsloth chat
```

Danach in der App unter ⚙️ Einstellungen:
- **Server-URL**: `http://localhost:8080/v1` (bzw. den Port/API-Key, den Unsloth anzeigt)
- **API-Key**: den von Unsloth generierten Schlüssel eintragen
- **Verbindung testen** klicken → das geladene Modell wird automatisch übernommen

### Alternativen
| Server | Standard-URL |
|---|---|
| llama.cpp `llama-server` | `http://localhost:8080/v1` |
| Ollama (`OLLAMA_ORIGINS=*` nicht nötig, App fragt direkt ab) | `http://localhost:11434/v1` |
| LM Studio (Developer → Server) | `http://localhost:1234/v1` |

## Installation & Start

```bash
npm install
npm start
```

## Entwicklung

```bash
npm test
```

Die Kernlogik (Speicher, Karten-Import, Prompt-Bau, LLM-Streaming) liegt unter `src/` und ist unabhängig von Electron mit `node:test` getestet.

## Datenablage

- Windows: `%APPDATA%/rp-chat-ai/rp-chat-ai/`
- macOS: `~/Library/Application Support/rp-chat-ai/rp-chat-ai/`
- Linux: `~/.config/rp-chat-ai/rp-chat-ai/`

Struktur: `characters/*.json`, `chats/<charakter-id>/*.json`, `settings.json`
