import { NextRequest, NextResponse } from 'next/server';
import { runTurn } from '@/lib/apex-ai/conversation/conversationManager';
import { sanitizeProject } from '@/lib/apex-ai/project/projectUpdates';

/**
 * POST /api/ai-assistant/chat
 * Apex AI: reasoning engine + structured project state. The client holds the
 * project state and sends it back with each turn.
 */
export async function POST(request: NextRequest) {
  try {
    const { message, conversationHistory, project } = await request.json();

    if (!message || typeof message !== 'string') {
      return NextResponse.json({ error: 'Invalid message' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY;
    if (!apiKey) {
      console.error('GEMINI_API_KEY not configured');
      return NextResponse.json({ error: 'AI service not configured' }, { status: 500 });
    }

    const history = (Array.isArray(conversationHistory) ? conversationHistory : [])
      .filter(
        (m: { role?: string; content?: unknown }) =>
          (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string'
      )
      .map((m: { role: 'user' | 'assistant'; content: string }) => ({ role: m.role, content: m.content }));

    const result = await runTurn({
      apiKey,
      message,
      history,
      project: sanitizeProject(project),
    });

    return NextResponse.json({
      message: result.reply,
      intent: result.intent,
      project: result.project,
      needsHuman: result.needsHuman,
      success: true,
    });
  } catch (error) {
    console.error('Chat endpoint error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
