/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * WORKSPACE ROUTES
 * Project/workspace management for VS Code extension sync
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { Router, Response } from 'express';
import { authenticateToken, AuthenticatedRequest, prisma } from '../middleware/auth.js';

const router = Router();

// ─────────────────────────────────────────────────────────────────────────────
// LIST WORKSPACES
// ─────────────────────────────────────────────────────────────────────────────

router.get('/', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const workspaces = await prisma.workspace.findMany({
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });

    res.json(workspaces);
  } catch (error) {
    console.error('List workspaces error:', error);
    res.status(500).json({ error: 'Failed to list workspaces' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// CREATE/UPDATE WORKSPACE
// ─────────────────────────────────────────────────────────────────────────────

router.post('/', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { name, path, gitRemote, gitBranch, fileCount } = req.body;

    if (!name || !path) {
      res.status(400).json({ error: 'Name and path are required' });
      return;
    }

    const workspace = await prisma.workspace.upsert({
      where: { id: req.body.id || 'new' },
      create: {
        name,
        path,
        gitRemote,
        gitBranch,
        fileCount: fileCount || 0,
      },
      update: {
        name,
        gitRemote,
        gitBranch,
        fileCount: fileCount || 0,
        updatedAt: new Date(),
      },
    });

    res.json(workspace);
  } catch (error) {
    console.error('Create workspace error:', error);
    res.status(500).json({ error: 'Failed to create workspace' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET WORKSPACE
// ─────────────────────────────────────────────────────────────────────────────

router.get('/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const workspace = await prisma.workspace.findUnique({
      where: { id: req.params.id },
    });

    if (!workspace) {
      res.status(404).json({ error: 'Workspace not found' });
      return;
    }

    res.json(workspace);
  } catch (error) {
    console.error('Get workspace error:', error);
    res.status(500).json({ error: 'Failed to get workspace' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// UPDATE WORKSPACE INDEX
// ─────────────────────────────────────────────────────────────────────────────

router.post('/:id/index', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { fileCount, files } = req.body;

    const workspace = await prisma.workspace.update({
      where: { id: req.params.id },
      data: {
        fileCount: fileCount || 0,
        lastIndexedAt: new Date(),
      },
    });

    res.json({
      ...workspace,
      message: `Indexed ${fileCount} files`,
    });
  } catch (error) {
    console.error('Index workspace error:', error);
    res.status(500).json({ error: 'Failed to index workspace' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// DELETE WORKSPACE
// ─────────────────────────────────────────────────────────────────────────────

router.delete('/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    await prisma.workspace.delete({
      where: { id: req.params.id },
    });

    res.json({ message: 'Workspace deleted' });
  } catch (error) {
    console.error('Delete workspace error:', error);
    res.status(500).json({ error: 'Failed to delete workspace' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// WORKSPACE CCCE METRICS
// ─────────────────────────────────────────────────────────────────────────────

router.get('/:id/metrics', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const workspace = await prisma.workspace.findUnique({
      where: { id: req.params.id },
    });

    if (!workspace) {
      res.status(404).json({ error: 'Workspace not found' });
      return;
    }

    res.json({
      phi: workspace.phi,
      lambda: workspace.lambda,
      gamma: workspace.gamma,
      xi: (workspace.phi * workspace.lambda) / (workspace.gamma + 2.176435e-8),
      lastIndexedAt: workspace.lastIndexedAt,
      fileCount: workspace.fileCount,
    });
  } catch (error) {
    console.error('Get metrics error:', error);
    res.status(500).json({ error: 'Failed to get metrics' });
  }
});

export default router;
