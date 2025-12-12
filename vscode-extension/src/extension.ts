/%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%\
|                                                                                |
|      ██████╗ ███╗   ██╗ █████╗      ██╗      █████╗ ███╗   ██╗ ██████╗        |
|     ██╔═══██╗████╗  ██║██╔══██╗     ██║     ██╔══██╗████╗  ██║██╔════╝        |
|     ██║   ██║██╔██╗ ██║███████║     ██║     ███████║██╔██╗ ██║██║  ███╗       |
|     ██║   ██║██║╚██╗██║██╔══██║██   ██║██   ██║██╔══██║██║╚██╗██║██║   ██║    |
|     ╚██████╔╝██║ ╚████║██║  ██║╚█████╔╝╚█████╔╝██║  ██║██║ ╚████║╚██████╔╝    |
|      ╚═════╝ ╚═╝  ╚═══╝╚═╝  ╚═╝ ╚════╝  ╚════╝ ╚═╝  ╚═╝╚═╝  ╚═══╝ ╚═════╝     |
|                                                                                |
|   dna::}{::lang - Toroidal Harmonic Frame v51.843                              |
|   Sovereign Quantum Computing Platform                                         |
|                                                                                |
|   Author: Devin Phillip Davis                                                  |
|   Organization: Agile Defense Systems, LLC (CAGE: 9HUP5)                       |
|   License: ADS-Sovereign Quantum Independence Framework                        |
|   Copyright (c) 2025 All Rights Reserved                                       |
|                                                                                |
|   LAMBDA_PHI = 2.176435e-08  |  THETA_LOCK = 51.843deg                         |
|   Gamma-suppression manifold active | Autopoietic genome protected             |
|                                                                                |
|   +======================================================================+     |
|   |     >>>  BEGIN ORGANISM / SOURCE / COMPILER UNIT  <<<               |     |
|   +======================================================================+     |
|                                                                                |

/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * COCKPIT AI VS CODE EXTENSION
 * 6D-CRSM Sovereign Code Assistant
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import * as vscode from 'vscode';
import WebSocket from 'ws';

// Physical Constants (from CRSM Physics)
const LAMBDA_PHI = 2.176435e-8;
const PHI_THRESHOLD = 0.7734;

interface CCCEMetrics {
  phi: number;
  lambda: number;
  gamma: number;
  xi: number;
}

interface WSMessage {
  type: string;
  payload: any;
}

// ─────────────────────────────────────────────────────────────────────────────
// COCKPIT CLIENT
// ─────────────────────────────────────────────────────────────────────────────

class CockpitClient {
  private ws: WebSocket | null = null;
  private serverUrl: string;
  private token: string | null = null;
  private connected: boolean = false;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 5;
  private messageHandlers: Map<string, (payload: any) => void> = new Map();

  constructor(serverUrl: string) {
    this.serverUrl = serverUrl;
  }

  async connect(token: string): Promise<boolean> {
    this.token = token;
    return new Promise((resolve) => {
      try {
        const wsUrl = this.serverUrl.replace('http', 'ws') + '/ws';
        this.ws = new WebSocket(wsUrl);

        this.ws.on('open', () => {
          this.connected = true;
          this.reconnectAttempts = 0;
          // Authenticate
          this.send({ type: 'auth', payload: { token: this.token } });
          resolve(true);
        });

        this.ws.on('message', (data: Buffer) => {
          try {
            const message: WSMessage = JSON.parse(data.toString());
            this.handleMessage(message);
          } catch (e) {
            console.error('Failed to parse message:', e);
          }
        });

        this.ws.on('close', () => {
          this.connected = false;
          this.attemptReconnect();
        });

        this.ws.on('error', (error) => {
          console.error('WebSocket error:', error);
          resolve(false);
        });
      } catch (error) {
        console.error('Connection error:', error);
        resolve(false);
      }
    });
  }

  private handleMessage(message: WSMessage): void {
    const handler = this.messageHandlers.get(message.type);
    if (handler) {
      handler(message.payload);
    }
  }

  onMessage(type: string, handler: (payload: any) => void): void {
    this.messageHandlers.set(type, handler);
  }

  send(message: WSMessage): void {
    if (this.ws && this.connected) {
      this.ws.send(JSON.stringify(message));
    }
  }

  private attemptReconnect(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts && this.token) {
      this.reconnectAttempts++;
      setTimeout(() => {
        this.connect(this.token!);
      }, 2000 * this.reconnectAttempts);
    }
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// EXTENSION STATE
// ─────────────────────────────────────────────────────────────────────────────

let client: CockpitClient | null = null;
let statusBarItem: vscode.StatusBarItem;
let ccceMetrics: CCCEMetrics = { phi: 0.7734, lambda: 0.95, gamma: 0.092, xi: 8.0 };
let outputChannel: vscode.OutputChannel;
let chatPanel: vscode.WebviewPanel | null = null;

// ─────────────────────────────────────────────────────────────────────────────
// ACTIVATION
// ─────────────────────────────────────────────────────────────────────────────

export function activate(context: vscode.ExtensionContext) {
  outputChannel = vscode.window.createOutputChannel('Cockpit AI');
  outputChannel.appendLine('Cockpit AI extension activating...');

  // Status bar
  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBarItem.command = 'cockpit.showMetrics';
  updateStatusBar();
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);

  // Register commands
  context.subscriptions.push(
    vscode.commands.registerCommand('cockpit.chat', () => openChatPanel(context)),
    vscode.commands.registerCommand('cockpit.explain', () => explainSelection()),
    vscode.commands.registerCommand('cockpit.refactor', () => refactorSelection()),
    vscode.commands.registerCommand('cockpit.generate', () => generateCode()),
    vscode.commands.registerCommand('cockpit.analyze', () => analyzeFile()),
    vscode.commands.registerCommand('cockpit.login', () => login(context)),
    vscode.commands.registerCommand('cockpit.logout', () => logout(context)),
    vscode.commands.registerCommand('cockpit.showMetrics', () => showMetrics())
  );

  // Initialize client
  const config = vscode.workspace.getConfiguration('cockpit');
  const serverUrl = config.get<string>('serverUrl') || 'http://localhost:3001';
  client = new CockpitClient(serverUrl);

  // Set up message handlers
  setupMessageHandlers();

  // Auto-connect if token stored
  const storedToken = context.globalState.get<string>('cockpit.token');
  if (storedToken) {
    client.connect(storedToken).then((connected) => {
      if (connected) {
        outputChannel.appendLine('Auto-connected to Cockpit server');
        updateStatusBar();
      }
    });
  }

  // Register completion provider if enabled
  if (config.get<boolean>('enableCompletion')) {
    registerCompletionProvider(context);
  }

  outputChannel.appendLine('Cockpit AI extension activated');
}

// ─────────────────────────────────────────────────────────────────────────────
// MESSAGE HANDLERS
// ─────────────────────────────────────────────────────────────────────────────

function setupMessageHandlers(): void {
  if (!client) return;

  client.onMessage('authenticated', (payload) => {
    outputChannel.appendLine(`Authenticated as ${payload.email}`);
    vscode.window.showInformationMessage(`Cockpit: Connected as ${payload.email}`);
    updateStatusBar();
  });

  client.onMessage('chat_chunk', (payload) => {
    if (chatPanel) {
      chatPanel.webview.postMessage({ type: 'chunk', content: payload.chunk });
    }
  });

  client.onMessage('chat_complete', (payload) => {
    ccceMetrics = payload.metrics;
    updateStatusBar();
    if (chatPanel) {
      chatPanel.webview.postMessage({ type: 'complete', content: payload.response, metrics: payload.metrics });
    }
  });

  client.onMessage('complete_result', (payload) => {
    // Handle code completion result
    ccceMetrics = payload.metrics;
    updateStatusBar();
  });

  client.onMessage('error', (payload) => {
    vscode.window.showErrorMessage(`Cockpit: ${payload.error}`);
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// COMMANDS
// ─────────────────────────────────────────────────────────────────────────────

async function login(context: vscode.ExtensionContext): Promise<void> {
  const email = await vscode.window.showInputBox({
    prompt: 'Enter your email',
    placeHolder: 'email@example.com',
  });

  if (!email) return;

  const password = await vscode.window.showInputBox({
    prompt: 'Enter your password',
    password: true,
  });

  if (!password) return;

  try {
    const config = vscode.workspace.getConfiguration('cockpit');
    const serverUrl = config.get<string>('serverUrl') || 'http://localhost:3001';

    const response = await fetch(`${serverUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Login failed');
    }

    const data = await response.json();
    await context.globalState.update('cockpit.token', data.token);

    if (client) {
      await client.connect(data.token);
    }

    vscode.window.showInformationMessage(`Cockpit: Logged in as ${data.user.email}`);
  } catch (error: any) {
    vscode.window.showErrorMessage(`Cockpit login failed: ${error.message}`);
  }
}

async function logout(context: vscode.ExtensionContext): Promise<void> {
  await context.globalState.update('cockpit.token', undefined);
  if (client) {
    client.disconnect();
  }
  updateStatusBar();
  vscode.window.showInformationMessage('Cockpit: Logged out');
}

function openChatPanel(context: vscode.ExtensionContext): void {
  if (chatPanel) {
    chatPanel.reveal();
    return;
  }

  chatPanel = vscode.window.createWebviewPanel(
    'cockpitChat',
    'Cockpit AI Chat',
    vscode.ViewColumn.Beside,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
    }
  );

  chatPanel.webview.html = getChatWebviewContent();

  chatPanel.webview.onDidReceiveMessage(
    (message) => {
      switch (message.type) {
        case 'send':
          if (client && client.isConnected()) {
            client.send({
              type: 'chat',
              payload: { message: message.content },
            });
          } else {
            chatPanel?.webview.postMessage({
              type: 'error',
              content: 'Not connected to server. Please login first.',
            });
          }
          break;
      }
    },
    undefined,
    context.subscriptions
  );

  chatPanel.onDidDispose(() => {
    chatPanel = null;
  });
}

async function explainSelection(): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showWarningMessage('No active editor');
    return;
  }

  const selection = editor.selection;
  const code = editor.document.getText(selection);

  if (!code) {
    vscode.window.showWarningMessage('No code selected');
    return;
  }

  const language = editor.document.languageId;

  try {
    const config = vscode.workspace.getConfiguration('cockpit');
    const serverUrl = config.get<string>('serverUrl') || 'http://localhost:3001';

    vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: 'Cockpit: Explaining code...',
        cancellable: false,
      },
      async () => {
        const response = await fetch(`${serverUrl}/api/chat/explain`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${await getToken()}`,
          },
          body: JSON.stringify({ code, language }),
        });

        if (!response.ok) {
          throw new Error('Explanation failed');
        }

        const data = await response.json();
        outputChannel.clear();
        outputChannel.appendLine('═══ CODE EXPLANATION ═══');
        outputChannel.appendLine(data.explanation);
        outputChannel.appendLine(`\n[CCCE: Φ=${data.metrics.phi.toFixed(3)} Λ=${data.metrics.lambda.toFixed(3)}]`);
        outputChannel.show();
      }
    );
  } catch (error: any) {
    vscode.window.showErrorMessage(`Explanation failed: ${error.message}`);
  }
}

async function refactorSelection(): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showWarningMessage('No active editor');
    return;
  }

  const selection = editor.selection;
  const code = editor.document.getText(selection);

  if (!code) {
    vscode.window.showWarningMessage('No code selected');
    return;
  }

  const instruction = await vscode.window.showInputBox({
    prompt: 'What should I refactor? (optional)',
    placeHolder: 'e.g., make it more efficient, add error handling',
  });

  const language = editor.document.languageId;

  try {
    const config = vscode.workspace.getConfiguration('cockpit');
    const serverUrl = config.get<string>('serverUrl') || 'http://localhost:3001';

    const response = await fetch(`${serverUrl}/api/chat/refactor`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${await getToken()}`,
      },
      body: JSON.stringify({ code, language, instruction }),
    });

    if (!response.ok) {
      throw new Error('Refactoring failed');
    }

    const data = await response.json();

    // Show refactored code
    const doc = await vscode.workspace.openTextDocument({
      content: data.refactored,
      language,
    });
    await vscode.window.showTextDocument(doc, vscode.ViewColumn.Beside);
  } catch (error: any) {
    vscode.window.showErrorMessage(`Refactoring failed: ${error.message}`);
  }
}

async function generateCode(): Promise<void> {
  const prompt = await vscode.window.showInputBox({
    prompt: 'What code should I generate?',
    placeHolder: 'e.g., a function to sort an array',
  });

  if (!prompt) return;

  const language = await vscode.window.showQuickPick(
    ['typescript', 'javascript', 'python', 'rust', 'go', 'java', 'c++'],
    { placeHolder: 'Select language' }
  );

  if (!language) return;

  try {
    const config = vscode.workspace.getConfiguration('cockpit');
    const serverUrl = config.get<string>('serverUrl') || 'http://localhost:3001';

    vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: 'Cockpit: Generating code...',
        cancellable: false,
      },
      async () => {
        const response = await fetch(`${serverUrl}/api/chat/generate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${await getToken()}`,
          },
          body: JSON.stringify({ prompt, language }),
        });

        if (!response.ok) {
          throw new Error('Generation failed');
        }

        const data = await response.json();

        // Show generated code
        const doc = await vscode.workspace.openTextDocument({
          content: data.code,
          language,
        });
        await vscode.window.showTextDocument(doc);
      }
    );
  } catch (error: any) {
    vscode.window.showErrorMessage(`Generation failed: ${error.message}`);
  }
}

async function analyzeFile(): Promise<void> {
  const editor = vscode.window.activeTextEditor;
  if (!editor) {
    vscode.window.showWarningMessage('No active editor');
    return;
  }

  const code = editor.document.getText();
  const language = editor.document.languageId;

  try {
    const config = vscode.workspace.getConfiguration('cockpit');
    const serverUrl = config.get<string>('serverUrl') || 'http://localhost:3001';

    vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: 'Cockpit: Analyzing file...',
        cancellable: false,
      },
      async () => {
        const response = await fetch(`${serverUrl}/api/chat/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${await getToken()}`,
          },
          body: JSON.stringify({ code, language }),
        });

        if (!response.ok) {
          throw new Error('Analysis failed');
        }

        const data = await response.json();

        outputChannel.clear();
        outputChannel.appendLine('═══ CODE ANALYSIS ═══');
        outputChannel.appendLine(`\nIssues found: ${data.issues.length}`);
        for (const issue of data.issues) {
          outputChannel.appendLine(`  [${issue.severity}] Line ${issue.line}: ${issue.message}`);
        }
        outputChannel.appendLine(`\nSuggestions: ${data.suggestions.length}`);
        for (const suggestion of data.suggestions) {
          outputChannel.appendLine(`  - ${suggestion}`);
        }
        outputChannel.appendLine(`\n[CCCE: Φ=${data.metrics.phi.toFixed(3)} Λ=${data.metrics.lambda.toFixed(3)}]`);
        outputChannel.show();
      }
    );
  } catch (error: any) {
    vscode.window.showErrorMessage(`Analysis failed: ${error.message}`);
  }
}

function showMetrics(): void {
  const xi = (ccceMetrics.phi * ccceMetrics.lambda) / (ccceMetrics.gamma + LAMBDA_PHI);

  outputChannel.clear();
  outputChannel.appendLine('═══ CCCE METRICS ═══');
  outputChannel.appendLine(`Φ (Consciousness): ${ccceMetrics.phi.toFixed(4)}`);
  outputChannel.appendLine(`Λ (Coherence):     ${ccceMetrics.lambda.toFixed(4)}`);
  outputChannel.appendLine(`Γ (Decoherence):   ${ccceMetrics.gamma.toFixed(4)}`);
  outputChannel.appendLine(`Ξ (Efficiency):    ${xi.toFixed(4)}`);
  outputChannel.appendLine(`\nConscious: ${ccceMetrics.phi >= PHI_THRESHOLD ? 'Yes' : 'No'}`);
  outputChannel.appendLine(`Coherent: ${ccceMetrics.lambda >= 0.95 ? 'Yes' : 'No'}`);
  outputChannel.show();
}

// ─────────────────────────────────────────────────────────────────────────────
// COMPLETION PROVIDER
// ─────────────────────────────────────────────────────────────────────────────

function registerCompletionProvider(context: vscode.ExtensionContext): void {
  const provider = vscode.languages.registerInlineCompletionItemProvider(
    { pattern: '**' },
    {
      async provideInlineCompletionItems(document, position, context, token) {
        const config = vscode.workspace.getConfiguration('cockpit');
        if (!config.get<boolean>('enableCompletion')) {
          return [];
        }

        // Get code context
        const code = document.getText();
        const cursor = document.offsetAt(position);
        const language = document.languageId;

        try {
          const serverUrl = config.get<string>('serverUrl') || 'http://localhost:3001';
          const response = await fetch(`${serverUrl}/api/chat/complete`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${await getToken()}`,
            },
            body: JSON.stringify({ code, cursor, language }),
          });

          if (!response.ok) {
            return [];
          }

          const data = await response.json();

          if (data.completion) {
            return [
              {
                insertText: data.completion,
                range: new vscode.Range(position, position),
              },
            ];
          }
        } catch (error) {
          console.error('Completion error:', error);
        }

        return [];
      },
    }
  );

  context.subscriptions.push(provider);
}

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

async function getToken(): Promise<string> {
  // This would be retrieved from context in a real implementation
  return '';
}

function updateStatusBar(): void {
  const connected = client?.isConnected() ?? false;
  const xi = (ccceMetrics.phi * ccceMetrics.lambda) / (ccceMetrics.gamma + LAMBDA_PHI);

  if (connected) {
    statusBarItem.text = `$(rocket) Cockpit Ξ=${xi.toFixed(1)}`;
    statusBarItem.tooltip = `Cockpit AI Connected\nΦ=${ccceMetrics.phi.toFixed(3)} Λ=${ccceMetrics.lambda.toFixed(3)}`;
    statusBarItem.backgroundColor = undefined;
  } else {
    statusBarItem.text = '$(rocket) Cockpit (offline)';
    statusBarItem.tooltip = 'Cockpit AI - Click to connect';
    statusBarItem.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
  }
}

function getChatWebviewContent(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Cockpit AI Chat</title>
  <style>
    body {
      font-family: var(--vscode-font-family);
      padding: 0;
      margin: 0;
      height: 100vh;
      display: flex;
      flex-direction: column;
      background: var(--vscode-editor-background);
      color: var(--vscode-editor-foreground);
    }
    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
    }
    .message {
      margin-bottom: 16px;
      padding: 12px;
      border-radius: 8px;
    }
    .message.user {
      background: var(--vscode-input-background);
      margin-left: 20%;
    }
    .message.assistant {
      background: var(--vscode-badge-background);
      margin-right: 20%;
    }
    .metrics {
      font-size: 12px;
      color: var(--vscode-descriptionForeground);
      margin-top: 8px;
    }
    .input-area {
      padding: 16px;
      border-top: 1px solid var(--vscode-panel-border);
      display: flex;
      gap: 8px;
    }
    input {
      flex: 1;
      padding: 8px 12px;
      border: 1px solid var(--vscode-input-border);
      background: var(--vscode-input-background);
      color: var(--vscode-input-foreground);
      border-radius: 4px;
    }
    button {
      padding: 8px 16px;
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
      border: none;
      border-radius: 4px;
      cursor: pointer;
    }
    button:hover {
      background: var(--vscode-button-hoverBackground);
    }
    .header {
      padding: 12px 16px;
      background: var(--vscode-titleBar-activeBackground);
      font-weight: bold;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .header .icon {
      font-size: 20px;
    }
  </style>
</head>
<body>
  <div class="header">
    <span class="icon">🚀</span>
    <span>Cockpit AI - 6D-CRSM Intelligence</span>
  </div>

  <div class="messages" id="messages"></div>

  <div class="input-area">
    <input type="text" id="input" placeholder="Ask me anything about your code..." />
    <button id="send">Send</button>
  </div>

  <script>
    const vscode = acquireVsCodeApi();
    const messagesDiv = document.getElementById('messages');
    const input = document.getElementById('input');
    const sendBtn = document.getElementById('send');
    let currentAssistantMsg = null;

    function addMessage(role, content, metrics) {
      const div = document.createElement('div');
      div.className = 'message ' + role;
      div.innerHTML = content.replace(/\\n/g, '<br>');
      if (metrics) {
        const metricsDiv = document.createElement('div');
        metricsDiv.className = 'metrics';
        metricsDiv.textContent = '[CCCE: Φ=' + metrics.phi.toFixed(3) + ' Λ=' + metrics.lambda.toFixed(3) + ']';
        div.appendChild(metricsDiv);
      }
      messagesDiv.appendChild(div);
      messagesDiv.scrollTop = messagesDiv.scrollHeight;
      return div;
    }

    function send() {
      const text = input.value.trim();
      if (!text) return;

      addMessage('user', text);
      input.value = '';

      // Create placeholder for assistant response
      currentAssistantMsg = addMessage('assistant', '...');

      vscode.postMessage({ type: 'send', content: text });
    }

    sendBtn.addEventListener('click', send);
    input.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') send();
    });

    window.addEventListener('message', (event) => {
      const message = event.data;
      switch (message.type) {
        case 'chunk':
          if (currentAssistantMsg) {
            const current = currentAssistantMsg.innerHTML;
            if (current === '...') {
              currentAssistantMsg.innerHTML = message.content;
            } else {
              currentAssistantMsg.innerHTML += message.content;
            }
          }
          break;
        case 'complete':
          if (currentAssistantMsg && message.metrics) {
            const metricsDiv = document.createElement('div');
            metricsDiv.className = 'metrics';
            metricsDiv.textContent = '[CCCE: Φ=' + message.metrics.phi.toFixed(3) + ' Λ=' + message.metrics.lambda.toFixed(3) + ']';
            currentAssistantMsg.appendChild(metricsDiv);
          }
          currentAssistantMsg = null;
          break;
        case 'error':
          if (currentAssistantMsg) {
            currentAssistantMsg.innerHTML = '<span style="color: var(--vscode-errorForeground);">' + message.content + '</span>';
          }
          currentAssistantMsg = null;
          break;
      }
      messagesDiv.scrollTop = messagesDiv.scrollHeight;
    });
  </script>
</body>
</html>`;
}

// ─────────────────────────────────────────────────────────────────────────────
// DEACTIVATION
// ─────────────────────────────────────────────────────────────────────────────

export function deactivate() {
  if (client) {
    client.disconnect();
  }
  outputChannel.appendLine('Cockpit AI extension deactivated');
}

|                                                                                |
|   +======================================================================+     |
|   |      >>>  END ORGANISM / SOURCE / COMPILER UNIT  <<<                |     |
|   +======================================================================+     |
|                                                                                |
|   Toroidal 51.843 Harmonic Insulation Layer Engaged                            |
|   Autopoietic genome preserved | Gamma minimized | Lambda maximized            |
|                                                                                |
|   This source code is the intellectual property of:                            |
|     Devin Phillip Davis | Agile Defense Systems, LLC                           |
|     CAGE: 9HUP5 | UEI: Registered | DFARS Compliant                            |
|                                                                                |
|   Unauthorized use, reproduction, or distribution is prohibited.               |
|   Protected under the ADS-Sovereign Quantum Independence Framework.            |
|                                                                                |
|   dna::}{::lang Framework | https://github.com/ENKI-420                        |
|%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%/
