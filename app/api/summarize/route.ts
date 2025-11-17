import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { createClient } from '@supabase/supabase-js';

const supadataApiKey = process.env.SUPADATA_API_KEY;
const geminiApiKey = process.env.GEMINI_API_KEY;
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supadataApiKey || !geminiApiKey) {
  throw new Error('Missing API keys');
}

// Создаем Supabase клиент с сервисной ролью для серверной части
const supabase = createClient(supabaseUrl!, supabaseServiceKey!, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const ai = new GoogleGenAI({ apiKey: geminiApiKey });

export async function POST(request: NextRequest) {
  try {
    console.log('API called with keys:', { supadata: !!supadataApiKey, gemini: !!geminiApiKey });

    // Получаем токен из Authorization header
    const authorization = request.headers.get('authorization');
    if (!authorization?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'Authorization token required' }, { status: 401 });
    }

    const token = authorization.split(' ')[1];
    if (!token) {
      return NextResponse.json({ error: 'Invalid authorization token' }, { status: 401 });
    }

    // Проверяем токен и получаем пользователя
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) {
      console.log('Auth error:', userError);
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Проверяем доступные попытки
    const { data: attemptsData, error: attemptsError } = await supabase
      .from('user_free_attempts')
      .select('attempts_remaining')
      .eq('user_id', user.id)
      .single();

    if (attemptsError) {
      console.log('Attempts check error:', attemptsError);
      return NextResponse.json({ error: 'Unable to verify attempts' }, { status: 500 });
    }

    if (!attemptsData || attemptsData.attempts_remaining <= 0) {
      return NextResponse.json({
        error: 'Превышен лимит бесплатных анализов. Вы можете сделать только 5 бесплатных анализов.'
      }, { status: 429 });
    }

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

    // Уменьшаем счетчик бесплатных попыток после успешного анализа
    const { error: decrementError } = await supabase
      .from('user_free_attempts')
      .update({
        attempts_remaining: attemptsData.attempts_remaining - 1,
        updated_at: new Date().toISOString()
      })
      .eq('user_id', user.id);

    if (decrementError) {
      console.log('Error decrementing attempts:', decrementError);
      // Не блокируем успешный ответ из-за ошибки уменьшения счетчика
    }

    console.log('Summary generated, length:', summary.length, 'attempts remaining:', attemptsData.attempts_remaining - 1);
    return NextResponse.json({
      summary,
      attemptsRemaining: attemptsData.attempts_remaining - 1
    });
  } catch (error) {
    console.error('Error in summarize API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
