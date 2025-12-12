/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * DEVICE MESH API ROUTES
 * DARPA-Grade Device Synchronization via Supabase
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { Router, Request, Response } from 'express';
import { supabase, DeviceMeshState } from '../services/supabase.js';

const router = Router();

/**
 * GET /api/mesh/devices
 * Get all devices in the mesh
 */
router.get('/devices', async (req: Request, res: Response) => {
  try {
    const devices = await supabase.getMeshDevices();
    res.json({
      success: true,
      devices,
      count: devices.length,
      connected: supabase.isConnected(),
    });
  } catch (error) {
    console.error('Failed to get mesh devices:', error);
    res.status(500).json({ error: 'Failed to get mesh devices' });
  }
});

/**
 * GET /api/mesh/device/:deviceId
 * Get a specific device
 */
router.get('/device/:deviceId', async (req: Request, res: Response) => {
  try {
    const { deviceId } = req.params;
    const device = await supabase.getDevice(deviceId);

    if (!device) {
      return res.status(404).json({ error: 'Device not found' });
    }

    res.json({ success: true, device });
  } catch (error) {
    console.error('Failed to get device:', error);
    res.status(500).json({ error: 'Failed to get device' });
  }
});

/**
 * POST /api/mesh/register
 * Register a device in the mesh
 */
router.post('/register', async (req: Request, res: Response) => {
  try {
    const {
      device_id,
      device_type,
      hostname,
      phi = 0.5,
      lambda = 0.8,
      gamma = 0.1,
      metadata = {},
    } = req.body;

    if (!device_id || !device_type || !hostname) {
      return res.status(400).json({
        error: 'Missing required fields: device_id, device_type, hostname',
      });
    }

    const validTypes = ['PC', 'LAPTOP', 'PHONE', 'TABLET'];
    if (!validTypes.includes(device_type)) {
      return res.status(400).json({
        error: `Invalid device_type. Must be one of: ${validTypes.join(', ')}`,
      });
    }

    const device = await supabase.registerDevice({
      device_id,
      device_type,
      hostname,
      status: 'online',
      phi,
      lambda,
      gamma,
      last_seen: new Date().toISOString(),
      metadata,
    });

    if (!device) {
      return res.status(500).json({ error: 'Failed to register device' });
    }

    res.json({
      success: true,
      device,
      message: `Device ${device_id} registered in mesh`,
    });
  } catch (error) {
    console.error('Failed to register device:', error);
    res.status(500).json({ error: 'Failed to register device' });
  }
});

/**
 * PUT /api/mesh/metrics
 * Update device CCCE metrics
 */
router.put('/metrics', async (req: Request, res: Response) => {
  try {
    const { device_id, phi, lambda, gamma } = req.body;

    if (!device_id) {
      return res.status(400).json({ error: 'Missing device_id' });
    }

    // Validate metrics
    if (
      (phi !== undefined && (phi < 0 || phi > 1)) ||
      (lambda !== undefined && (lambda < 0 || lambda > 1)) ||
      (gamma !== undefined && (gamma < 0 || gamma > 1))
    ) {
      return res.status(400).json({
        error: 'Metrics must be between 0 and 1',
      });
    }

    const success = await supabase.updateMetrics(device_id, {
      phi: phi ?? 0.5,
      lambda: lambda ?? 0.8,
      gamma: gamma ?? 0.1,
    });

    if (!success) {
      return res.status(500).json({ error: 'Failed to update metrics' });
    }

    const xi = ((lambda ?? 0.8) * (phi ?? 0.5)) / ((gamma ?? 0.1) || 0.001);

    res.json({
      success: true,
      device_id,
      metrics: { phi, lambda, gamma, xi },
      message: 'Metrics updated',
    });
  } catch (error) {
    console.error('Failed to update metrics:', error);
    res.status(500).json({ error: 'Failed to update metrics' });
  }
});

/**
 * PUT /api/mesh/status
 * Update device status
 */
router.put('/status', async (req: Request, res: Response) => {
  try {
    const { device_id, status } = req.body;

    if (!device_id || !status) {
      return res.status(400).json({ error: 'Missing device_id or status' });
    }

    const validStatuses = ['online', 'offline', 'syncing'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        error: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const success = await supabase.setDeviceStatus(device_id, status);

    if (!success) {
      return res.status(500).json({ error: 'Failed to update status' });
    }

    res.json({
      success: true,
      device_id,
      status,
      message: `Device status set to ${status}`,
    });
  } catch (error) {
    console.error('Failed to update status:', error);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

/**
 * GET /api/mesh/metrics/:deviceId
 * Get metrics history for a device
 */
router.get('/metrics/:deviceId', async (req: Request, res: Response) => {
  try {
    const { deviceId } = req.params;
    const limit = parseInt(req.query.limit as string) || 100;

    const history = await supabase.getMetricsHistory(deviceId, limit);

    res.json({
      success: true,
      device_id: deviceId,
      history,
      count: history.length,
    });
  } catch (error) {
    console.error('Failed to get metrics history:', error);
    res.status(500).json({ error: 'Failed to get metrics history' });
  }
});

/**
 * GET /api/mesh/topology
 * Get mesh topology visualization data
 */
router.get('/topology', async (req: Request, res: Response) => {
  try {
    const devices = await supabase.getMeshDevices();

    // Build topology structure
    const topology = {
      nodes: devices.map((d) => ({
        id: d.device_id,
        type: d.device_type,
        hostname: d.hostname,
        status: d.status,
        metrics: {
          phi: d.phi,
          lambda: d.lambda,
          gamma: d.gamma,
          xi: d.xi,
        },
      })),
      edges: [] as { source: string; target: string; type: string }[],
      aggregate: {
        totalDevices: devices.length,
        onlineDevices: devices.filter((d) => d.status === 'online').length,
        avgPhi: devices.reduce((acc, d) => acc + d.phi, 0) / (devices.length || 1),
        avgLambda: devices.reduce((acc, d) => acc + d.lambda, 0) / (devices.length || 1),
        avgGamma: devices.reduce((acc, d) => acc + d.gamma, 0) / (devices.length || 1),
      },
    };

    // Create edges (all devices connected to PC as hub)
    const pcDevice = devices.find((d) => d.device_type === 'PC');
    if (pcDevice) {
      topology.edges = devices
        .filter((d) => d.device_id !== pcDevice.device_id)
        .map((d) => ({
          source: pcDevice.device_id,
          target: d.device_id,
          type: 'mesh',
        }));
    }

    res.json({
      success: true,
      topology,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Failed to get topology:', error);
    res.status(500).json({ error: 'Failed to get topology' });
  }
});

/**
 * POST /api/mesh/sync/conversation
 * Sync a conversation across devices
 */
router.post('/sync/conversation', async (req: Request, res: Response) => {
  try {
    const { id, user_id, device_id, title, messages, ccce_state } = req.body;

    if (!id || !user_id || !device_id) {
      return res.status(400).json({
        error: 'Missing required fields: id, user_id, device_id',
      });
    }

    const success = await supabase.syncConversation({
      id,
      user_id,
      device_id,
      title: title || 'New Conversation',
      messages: messages || [],
      ccce_state: ccce_state || { phi: 0.5, lambda: 0.8, gamma: 0.1 },
    });

    if (!success) {
      return res.status(500).json({ error: 'Failed to sync conversation' });
    }

    res.json({
      success: true,
      id,
      message: 'Conversation synced across mesh',
    });
  } catch (error) {
    console.error('Failed to sync conversation:', error);
    res.status(500).json({ error: 'Failed to sync conversation' });
  }
});

/**
 * GET /api/mesh/sync/conversations/:userId
 * Get synced conversations for a user
 */
router.get('/sync/conversations/:userId', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const conversations = await supabase.getSyncedConversations(userId);

    res.json({
      success: true,
      conversations,
      count: conversations.length,
    });
  } catch (error) {
    console.error('Failed to get conversations:', error);
    res.status(500).json({ error: 'Failed to get conversations' });
  }
});

/**
 * GET /api/mesh/health
 * Check mesh service health
 */
router.get('/health', async (req: Request, res: Response) => {
  const connected = supabase.isConnected();

  res.json({
    status: connected ? 'healthy' : 'degraded',
    supabase: connected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

export default router;
