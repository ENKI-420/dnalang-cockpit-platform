/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * CHAT ROUTES
 * Conversations and messages with 6D-CRSM engine
 * ═══════════════════════════════════════════════════════════════════════════════
 */

import { Router, Response } from 'express';
import { authenticateToken, checkTokenLimit, AuthenticatedRequest, prisma } from '../middleware/auth.js';
import { CRSMEngine } from '../services/crsm-engine.js';

const router = Router();

// ─────────────────────────────────────────────────────────────────────────────
// CREATE CONVERSATION
// ─────────────────────────────────────────────────────────────────────────────

router.post('/conversations', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { title, projectPath, workspaceId } = req.body;

    const conversation = await prisma.conversation.create({
      data: {
        userId: req.user!.id,
        title: title || 'New Conversation',
        projectPath,
        workspaceId,
      },
    });

    res.status(201).json(conversation);
  } catch (error) {
    console.error('Create conversation error:', error);
    res.status(500).json({ error: 'Failed to create conversation' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// LIST CONVERSATIONS
// ─────────────────────────────────────────────────────────────────────────────

router.get('/conversations', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { limit = '20', offset = '0' } = req.query;

    const conversations = await prisma.conversation.findMany({
      where: { userId: req.user!.id },
      orderBy: { updatedAt: 'desc' },
      take: parseInt(limit as string),
      skip: parseInt(offset as string),
      include: {
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    res.json(conversations);
  } catch (error) {
    console.error('List conversations error:', error);
    res.status(500).json({ error: 'Failed to list conversations' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET CONVERSATION WITH MESSAGES
// ─────────────────────────────────────────────────────────────────────────────

router.get('/conversations/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: req.params.id,
        userId: req.user!.id,
      },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!conversation) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    res.json(conversation);
  } catch (error) {
    console.error('Get conversation error:', error);
    res.status(500).json({ error: 'Failed to get conversation' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// DELETE CONVERSATION
// ─────────────────────────────────────────────────────────────────────────────

router.delete('/conversations/:id', authenticateToken, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: req.params.id,
        userId: req.user!.id,
      },
    });

    if (!conversation) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    await prisma.conversation.delete({
      where: { id: req.params.id },
    });

    res.json({ message: 'Conversation deleted' });
  } catch (error) {
    console.error('Delete conversation error:', error);
    res.status(500).json({ error: 'Failed to delete conversation' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// SEND MESSAGE (MAIN CHAT ENDPOINT)
// ─────────────────────────────────────────────────────────────────────────────

router.post(
  '/conversations/:id/messages',
  authenticateToken,
  checkTokenLimit,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { content, language, filePath } = req.body;

      if (!content) {
        res.status(400).json({ error: 'Message content required' });
        return;
      }

      // Verify conversation exists and belongs to user
      const conversation = await prisma.conversation.findFirst({
        where: {
          id: req.params.id,
          userId: req.user!.id,
        },
        include: {
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 10,
          },
        },
      });

      if (!conversation) {
        res.status(404).json({ error: 'Conversation not found' });
        return;
      }

      // Get context from recent messages
      const context = conversation.messages.map((m) => `${m.role}: ${m.content}`).reverse();

      // Save user message
      const userMessage = await prisma.message.create({
        data: {
          conversationId: conversation.id,
          role: 'user',
          content,
          language,
          filePath,
          tokens: Math.ceil(content.length / 4),
        },
      });

      // Get response from CRSM engine
      const response = await CRSMEngine.chat(content, context);

      // Save assistant message
      const assistantMessage = await prisma.message.create({
        data: {
          conversationId: conversation.id,
          role: 'assistant',
          content: response.response,
          tokens: response.tokens,
          phi: response.metrics.phi,
          lambda: response.metrics.lambda,
          gamma: response.metrics.gamma,
        },
      });

      // Update user token usage
      const totalTokens = userMessage.tokens + assistantMessage.tokens;
      await prisma.user.update({
        where: { id: req.user!.id },
        data: {
          tokensUsed: { increment: totalTokens },
          lastRequestAt: new Date(),
        },
      });

      // Record usage
      await prisma.usageRecord.create({
        data: {
          userId: req.user!.id,
          type: 'chat',
          tokens: totalTokens,
          conversationId: conversation.id,
        },
      });

      // Update conversation CCCE
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: {
          phi: response.metrics.phi,
          lambda: response.metrics.lambda,
          gamma: response.metrics.gamma,
          updatedAt: new Date(),
        },
      });

      res.json({
        userMessage,
        assistantMessage,
        metrics: response.metrics,
        tokensUsed: totalTokens,
        tokensRemaining: req.user!.tokensLimit - req.user!.tokensUsed - totalTokens,
      });
    } catch (error) {
      console.error('Send message error:', error);
      res.status(500).json({ error: 'Failed to send message' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// CODE COMPLETION (for VS Code extension)
// ─────────────────────────────────────────────────────────────────────────────

router.post(
  '/complete',
  authenticateToken,
  checkTokenLimit,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { code, language, cursor, context } = req.body;

      if (!code || !language || cursor === undefined) {
        res.status(400).json({ error: 'code, language, and cursor required' });
        return;
      }

      const completion = await CRSMEngine.codeComplete(code, language, cursor, context);

      // Update usage
      await prisma.user.update({
        where: { id: req.user!.id },
        data: {
          tokensUsed: { increment: completion.tokens },
          lastRequestAt: new Date(),
        },
      });

      await prisma.usageRecord.create({
        data: {
          userId: req.user!.id,
          type: 'code_completion',
          tokens: completion.tokens,
        },
      });

      res.json(completion);
    } catch (error) {
      console.error('Code completion error:', error);
      res.status(500).json({ error: 'Completion failed' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// CODE ANALYSIS
// ─────────────────────────────────────────────────────────────────────────────

router.post(
  '/analyze',
  authenticateToken,
  checkTokenLimit,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { code, language } = req.body;

      if (!code || !language) {
        res.status(400).json({ error: 'code and language required' });
        return;
      }

      const analysis = await CRSMEngine.analyzeCode(code, language);

      await prisma.usageRecord.create({
        data: {
          userId: req.user!.id,
          type: 'analyze',
          tokens: Math.ceil(code.length / 4),
        },
      });

      res.json(analysis);
    } catch (error) {
      console.error('Code analysis error:', error);
      res.status(500).json({ error: 'Analysis failed' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// CODE EXPLANATION
// ─────────────────────────────────────────────────────────────────────────────

router.post(
  '/explain',
  authenticateToken,
  checkTokenLimit,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { code, language } = req.body;

      if (!code || !language) {
        res.status(400).json({ error: 'code and language required' });
        return;
      }

      const explanation = await CRSMEngine.explainCode(code, language);

      await prisma.user.update({
        where: { id: req.user!.id },
        data: { tokensUsed: { increment: explanation.tokens } },
      });

      await prisma.usageRecord.create({
        data: {
          userId: req.user!.id,
          type: 'explain',
          tokens: explanation.tokens,
        },
      });

      res.json(explanation);
    } catch (error) {
      console.error('Code explanation error:', error);
      res.status(500).json({ error: 'Explanation failed' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// CODE REFACTORING
// ─────────────────────────────────────────────────────────────────────────────

router.post(
  '/refactor',
  authenticateToken,
  checkTokenLimit,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { code, language, instruction } = req.body;

      if (!code || !language) {
        res.status(400).json({ error: 'code and language required' });
        return;
      }

      const refactored = await CRSMEngine.refactorCode(code, language, instruction);

      await prisma.user.update({
        where: { id: req.user!.id },
        data: { tokensUsed: { increment: refactored.tokens } },
      });

      await prisma.usageRecord.create({
        data: {
          userId: req.user!.id,
          type: 'refactor',
          tokens: refactored.tokens,
        },
      });

      res.json(refactored);
    } catch (error) {
      console.error('Code refactor error:', error);
      res.status(500).json({ error: 'Refactoring failed' });
    }
  }
);

// ─────────────────────────────────────────────────────────────────────────────
// CODE GENERATION
// ─────────────────────────────────────────────────────────────────────────────

router.post(
  '/generate',
  authenticateToken,
  checkTokenLimit,
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { prompt, language } = req.body;

      if (!prompt || !language) {
        res.status(400).json({ error: 'prompt and language required' });
        return;
      }

      const generated = await CRSMEngine.generateCode(prompt, language);

      await prisma.user.update({
        where: { id: req.user!.id },
        data: { tokensUsed: { increment: generated.tokens } },
      });

      await prisma.usageRecord.create({
        data: {
          userId: req.user!.id,
          type: 'generate',
          tokens: generated.tokens,
        },
      });

      res.json(generated);
    } catch (error) {
      console.error('Code generation error:', error);
      res.status(500).json({ error: 'Generation failed' });
    }
  }
);

export default router;
