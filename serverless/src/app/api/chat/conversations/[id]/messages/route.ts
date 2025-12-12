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

import { NextRequest, NextResponse } from 'next/server';
import jwt from 'jsonwebtoken';
import { getDb, initDatabase } from '@/lib/db';
import { generateResponse, getMetrics } from '@/lib/crsm-engine';

const JWT_SECRET = process.env.JWT_SECRET || 'cockpit-secret-key';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'No token provided' },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: number };
    const { id: conversationId } = await params;

    const { content } = await request.json();

    if (!content) {
      return NextResponse.json(
        { error: 'Message content is required' },
        { status: 400 }
      );
    }

    const db = getDb();
    await initDatabase();

    // Verify conversation belongs to user
    const convCheck = await db.execute({
      sql: 'SELECT id FROM cockpit_conversations WHERE id = ? AND user_id = ?',
      args: [conversationId, decoded.userId],
    });

    if (convCheck.rows.length === 0) {
      return NextResponse.json(
        { error: 'Conversation not found' },
        { status: 404 }
      );
    }

    // Save user message
    const userMsgResult = await db.execute({
      sql: 'INSERT INTO cockpit_messages (conversation_id, role, content, tokens) VALUES (?, ?, ?, ?)',
      args: [conversationId, 'user', content, Math.ceil(content.length / 4)],
    });

    // Generate AI response
    const aiResponse = generateResponse(content);

    // Save AI response
    const aiMsgResult = await db.execute({
      sql: 'INSERT INTO cockpit_messages (conversation_id, role, content, tokens) VALUES (?, ?, ?, ?)',
      args: [conversationId, 'assistant', aiResponse.response, aiResponse.tokens],
    });

    // Update user tokens
    await db.execute({
      sql: 'UPDATE cockpit_users SET tokens_used = tokens_used + ? WHERE id = ?',
      args: [aiResponse.tokens, decoded.userId],
    });

    return NextResponse.json({
      userMessage: {
        id: Number(userMsgResult.lastInsertRowid),
        role: 'user',
        content,
      },
      assistantMessage: {
        id: Number(aiMsgResult.lastInsertRowid),
        role: 'assistant',
        content: aiResponse.response,
      },
      tokens: aiResponse.tokens,
      metrics: aiResponse.metrics,
    });
  } catch (error) {
    console.error('Send message error:', error);
    return NextResponse.json(
      { error: 'Failed to send message' },
      { status: 500 }
    );
  }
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
