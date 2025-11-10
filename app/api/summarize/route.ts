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
    console.log('API called with keys:', { supadata: !!supadataApiKey, gemini: !!geminiApiKey });

    const { videoUrl } = await request.json();
    console.log('Video URL:', videoUrl);

    if (!videoUrl) {
      return NextResponse.json({ error: 'videoUrl is required' }, { status: 400 });
    }

    // Step 1: Get transcript from Supadata
    console.log('Fetching transcript...');
    const transcriptResponse = await fetch(
      `https://api.supadata.ai/v1/youtube/transcript?url=${encodeURIComponent(videoUrl)}&text=true`,
      {
        headers: {
          'x-api-key': supadataApiKey as string,
        },
      }
    );

    console.log('Transcript response status:', transcriptResponse.status);

    if (!transcriptResponse.ok) {
      const errorData = await transcriptResponse.json();
      console.log('Transcript error:', errorData);
      return NextResponse.json(
        { error: `Failed to get transcript: ${errorData.message || 'Unknown error'}` },
        { status: transcriptResponse.status }
      );
    }

    const transcriptData = await transcriptResponse.json();
    console.log('Transcript data received');
    const transcript = transcriptData.content;

    if (!transcript) {
      return NextResponse.json({ error: 'No transcript available for this video' }, { status: 404 });
    }

    console.log('Transcript length:', transcript.length);

    // Step 2: Summarize with Gemini
    const prompt = `Создай краткое и структурированное содержание следующего текста в формате markdown. Используй заголовки, списки и выделения для лучшей читаемости. Текст: ${transcript}`;

    console.log('Calling Gemini...');
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: prompt,
    });

    console.log('Gemini response received');
    const summary = response.candidates?.[0]?.content?.parts?.[0]?.text || 'No summary generated';

    console.log('Summary generated, length:', summary.length);
    return NextResponse.json({ summary });
  } catch (error) {
    console.error('Error in summarize API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
