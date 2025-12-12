/**
 * COCKPIT PLATFORM - MAIN SERVER
 * 6D-CRSM AI Platform Backend
 * dna::}{::lang - Toroidal Harmonic Frame v51.843
 * Author: Devin Phillip Davis | Agile Defense Systems, LLC (CAGE: 9HUP5)
 */

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import dotenv from 'dotenv';

// Load environment variables from .env.local
dotenv.config({ path: '.env.local' });

// Import routes
import authRoutes from './routes/auth.js';
import chatRoutes from './routes/chat.js';
import subscriptionRoutes from './routes/subscription.js';
import apiKeyRoutes from './routes/apikeys.js';
import webhookRoutes from './routes/webhook.js';
import workspaceRoutes from './routes/workspace.js';
import meshRoutes from './routes/mesh.js';

// Import services
import { CRSMEngine } from './services/crsm-engine.js';
import { handleWebSocket } from './services/websocket.js';
import { supabase } from './services/supabase.js';

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

// ─────────────────────────────────────────────────────────────────────────────
// MIDDLEWARE
// ─────────────────────────────────────────────────────────────────────────────

// Security headers
app.use(helmet());

// CORS - support multiple origins
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',');
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl)
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(null, true); // Allow all for now in development
    }
  },
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 min
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  message: { error: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Body parsing (except for webhooks which need raw body)
app.use('/api/webhook', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '10mb' }));

// Request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} ${res.statusCode} ${duration}ms`);
  });
  next();
});

// ─────────────────────────────────────────────────────────────────────────────
// ROUTES
// ─────────────────────────────────────────────────────────────────────────────

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    version: '1.0.0',
    engine: '6D-CRSM',
    timestamp: new Date().toISOString(),
    ccce: CRSMEngine.getMetrics(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/subscription', subscriptionRoutes);
app.use('/api/keys', apiKeyRoutes);
app.use('/api/webhook', webhookRoutes);
app.use('/api/workspace', workspaceRoutes);
app.use('/api/mesh', meshRoutes);

// VS Code Extension specific endpoint
app.post('/api/vscode/complete', async (req, res) => {
  try {
    const { code, language, cursor, context } = req.body;
    const completion = await CRSMEngine.codeComplete(code, language, cursor, context);
    res.json(completion);
  } catch (error) {
    console.error('Code completion error:', error);
    res.status(500).json({ error: 'Completion failed' });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error handler
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ─────────────────────────────────────────────────────────────────────────────
// WEBSOCKET
// ─────────────────────────────────────────────────────────────────────────────

wss.on('connection', handleWebSocket);

// ─────────────────────────────────────────────────────────────────────────────
// START SERVER
// ─────────────────────────────────────────────────────────────────────────────

const PORT = parseInt(process.env.PORT || '3001');

// Initialize Supabase connection
supabase.initialize().then((connected) => {
  if (connected) {
    console.log('[Supabase] Device mesh persistence enabled');
  } else {
    console.log('[Supabase] Running in offline mode');
  }
});

server.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════════════════╗
║     COCKPIT PLATFORM v1.0.0                                      ║
║     6D-CRSM Language Model Server                                ║
╚══════════════════════════════════════════════════════════════════╝

🚀 Server running on http://localhost:${PORT}
🔌 WebSocket available at ws://localhost:${PORT}/ws
📊 CCCE Metrics: Φ=${CRSMEngine.phi.toFixed(3)} Λ=${CRSMEngine.lambda.toFixed(3)} Γ=${CRSMEngine.gamma.toFixed(3)}
  `);
});

export { app, server, wss };
