import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

const supadataApiKey = process.env.SUPADATA_API_KEY;
const geminiApiKey = process.env.GEMINI_API_KEY;

if (!supadataApiKey || !geminiApiKey) {
  throw new Error('Missing API keys');
}

const ai = new GoogleGenAI({ apiKey: geminiApiKey });

export async function POST(request: NextRequest) {
  try {
    const { videoUrl } = await request.json();

    if (!videoUrl) {
      return NextResponse.json({ error: 'videoUrl is required' }, { status: 400 });
    }

    // Step 1: Get transcript from Supadata
    const transcriptResponse = await fetch(
      `https://api.supadata.ai/v1/youtube/transcript?url=${encodeURIComponent(videoUrl)}&text=true`,
      {
        headers: {
          'x-api-key': supadataApiKey as string,
        },
      }
    );

    if (!transcriptResponse.ok) {
      const errorData = await transcriptResponse.json();
      return NextResponse.json(
        { error: `Failed to get transcript: ${errorData.message || 'Unknown error'}` },
        { status: transcriptResponse.status }
      );
    }

    const transcriptData = await transcriptResponse.json();
    const transcript = transcriptData.content;

    if (!transcript) {
      return NextResponse.json({ error: 'No transcript available for this video' }, { status: 404 });
    }

    // Step 2: Summarize with Gemini
    const prompt = `Создай краткое и структурированное содержание следующего текста в формате markdown. Используй заголовки, списки и выделения для лучшей читаемости. Текст: ${transcript}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: prompt,
    });

    const summary = response.text;

    return NextResponse.json({ summary });
  } catch (error) {
    console.error('Error in summarize API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
