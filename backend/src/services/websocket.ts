/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * WEBSOCKET SERVICE
 * Real-time streaming for chat and code completion
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { WebSocket } from 'ws';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import { CRSMEngine } from './crsm-engine.js';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'default-secret-change-me';

interface WSMessage {
  type: string;
  payload: any;
}

interface AuthenticatedSocket extends WebSocket {
  userId?: string;
  isAlive?: boolean;
}

// Active connections by user ID
const connections = new Map<string, Set<AuthenticatedSocket>>();

/**
 * Handle new WebSocket connection
 */
export function handleWebSocket(ws: AuthenticatedSocket): void {
  ws.isAlive = true;

  // Heartbeat
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', async (data) => {
    try {
      const message: WSMessage = JSON.parse(data.toString());
      await handleMessage(ws, message);
    } catch (error) {
      console.error('WebSocket message error:', error);
      sendError(ws, 'Invalid message format');
    }
  });

  ws.on('close', () => {
    if (ws.userId) {
      const userConnections = connections.get(ws.userId);
      if (userConnections) {
        userConnections.delete(ws);
        if (userConnections.size === 0) {
          connections.delete(ws.userId);
        }
      }
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });

  // Send welcome message
  send(ws, { type: 'connected', payload: { message: 'Connected to Cockpit Platform' } });
}

/**
 * Handle incoming WebSocket messages
 */
async function handleMessage(ws: AuthenticatedSocket, message: WSMessage): Promise<void> {
  switch (message.type) {
    case 'auth':
      await handleAuth(ws, message.payload);
      break;

    case 'chat':
      await handleChat(ws, message.payload);
      break;

    case 'complete':
      await handleComplete(ws, message.payload);
      break;

    case 'ping':
      send(ws, { type: 'pong', payload: { timestamp: Date.now() } });
      break;

    default:
      sendError(ws, `Unknown message type: ${message.type}`);
  }
}

/**
 * Authenticate WebSocket connection
 */
async function handleAuth(ws: AuthenticatedSocket, payload: { token: string }): Promise<void> {
  try {
    const decoded = jwt.verify(payload.token, JWT_SECRET) as { userId: string };

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        subscriptionTier: true,
        tokensLimit: true,
        tokensUsed: true,
      },
    });

    if (!user) {
      sendError(ws, 'User not found');
      return;
    }

    ws.userId = user.id;

    // Track connection
    if (!connections.has(user.id)) {
      connections.set(user.id, new Set());
    }
    connections.get(user.id)!.add(ws);

    send(ws, {
      type: 'authenticated',
      payload: {
        userId: user.id,
        email: user.email,
        tier: user.subscriptionTier,
        tokensRemaining: user.tokensLimit - user.tokensUsed,
      },
    });
  } catch (error) {
    sendError(ws, 'Authentication failed');
  }
}

/**
 * Handle streaming chat
 */
async function handleChat(
  ws: AuthenticatedSocket,
  payload: { conversationId?: string; message: string; context?: string[] }
): Promise<void> {
  if (!ws.userId) {
    sendError(ws, 'Not authenticated');
    return;
  }

  // Check token limit
  const user = await prisma.user.findUnique({
    where: { id: ws.userId },
    select: { tokensUsed: true, tokensLimit: true },
  });

  if (!user || user.tokensUsed >= user.tokensLimit) {
    sendError(ws, 'Token limit exceeded');
    return;
  }

  try {
    // Signal start
    send(ws, { type: 'chat_start', payload: { timestamp: Date.now() } });

    // Get response from CRSM engine
    const response = await CRSMEngine.chat(payload.message, payload.context);

    // Stream response in chunks (simulated for now)
    const chunks = response.response.split(' ');
    let fullResponse = '';

    for (const chunk of chunks) {
      fullResponse += (fullResponse ? ' ' : '') + chunk;
      send(ws, {
        type: 'chat_chunk',
        payload: {
          chunk: chunk + ' ',
          fullResponse,
        },
      });
      // Small delay for streaming effect
      await new Promise((r) => setTimeout(r, 20));
    }

    // Update token usage
    await prisma.user.update({
      where: { id: ws.userId },
      data: { tokensUsed: { increment: response.tokens } },
    });

    // Signal completion
    send(ws, {
      type: 'chat_complete',
      payload: {
        response: response.response,
        tokens: response.tokens,
        metrics: response.metrics,
      },
    });
  } catch (error) {
    console.error('Chat error:', error);
    sendError(ws, 'Chat failed');
  }
}

/**
 * Handle code completion
 */
async function handleComplete(
  ws: AuthenticatedSocket,
  payload: { code: string; language: string; cursor: number; context?: string }
): Promise<void> {
  if (!ws.userId) {
    sendError(ws, 'Not authenticated');
    return;
  }

  try {
    send(ws, { type: 'complete_start', payload: { timestamp: Date.now() } });

    const completion = await CRSMEngine.codeComplete(
      payload.code,
      payload.language,
      payload.cursor,
      payload.context
    );

    // Update token usage
    await prisma.user.update({
      where: { id: ws.userId },
      data: { tokensUsed: { increment: completion.tokens } },
    });

    send(ws, {
      type: 'complete_result',
      payload: completion,
    });
  } catch (error) {
    console.error('Completion error:', error);
    sendError(ws, 'Completion failed');
  }
}

/**
 * Send message to WebSocket
 */
function send(ws: WebSocket, message: WSMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message));
  }
}

/**
 * Send error message
 */
function sendError(ws: WebSocket, error: string): void {
  send(ws, { type: 'error', payload: { error } });
}

/**
 * Broadcast to user's connections
 */
export function broadcastToUser(userId: string, message: WSMessage): void {
  const userConnections = connections.get(userId);
  if (userConnections) {
    for (const ws of userConnections) {
      send(ws, message);
    }
  }
}

/**
 * Get connection count
 */
export function getConnectionCount(): number {
  let count = 0;
  for (const userConns of connections.values()) {
    count += userConns.size;
  }
  return count;
}

// Heartbeat interval to clean up dead connections
setInterval(() => {
  for (const [userId, userConnections] of connections) {
    for (const ws of userConnections) {
      if (!ws.isAlive) {
        ws.terminate();
        userConnections.delete(ws);
      } else {
        ws.isAlive = false;
        ws.ping();
      }
    }
    if (userConnections.size === 0) {
      connections.delete(userId);
    }
  }
}, 30000);
