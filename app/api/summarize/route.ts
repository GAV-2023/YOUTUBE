import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { createClient } from '@supabase/supabase-js';

const supadataApiKey = process.env.SUPADATA_API_KEY;
const geminiApiKey = process.env.GEMINI_API_KEY;
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supadataApiKey || !geminiApiKey) {
  throw new Error('Missing API keys');
}

// Создаем два клиента: один с anon ключом для аутентификации, второй с service ключом для admin операций
const supabaseAuth = createClient(supabaseUrl!, supabaseAnonKey!, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const supabaseAdmin = createClient(supabaseUrl!, supabaseServiceKey!, {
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
    const { data, error } = await supabaseAuth.auth.getUser(token);
    if (error || !data.user) {
      console.log('Auth error:', error);
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = data.user;

    // Проверяем доступные попытки с помощью аутентифицированного клиента
    console.log('Checking attempts for user:', user.id);
    // Создаем аутентифицированного клиента для пользователя
    const supabaseUser = createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      },
      global: {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    });

    let { data: attemptsData, error: attemptsError } = await supabaseUser
      .from('user_free_attempts')
      .select('attempts_remaining')
      .eq('user_id', user.id)
      .single();

    console.log('Attempts data from DB:', attemptsData, 'Error:', attemptsError);

    // Если записи нет, создаем новую запись с 5 попытками
    if (attemptsError && attemptsError.code === 'PGRST116') {
      console.log('No attempts record found, creating new one');
      const { data: newRecord, error: createError } = await supabaseAdmin
        .from('user_free_attempts')
        .insert({
          user_id: user.id,
          attempts_remaining: 5
        })
        .select('attempts_remaining')
        .single();

      if (createError) {
        console.log('Error creating attempts record:', createError);
        // Продолжаем без ограничения попыток
        attemptsData = { attempts_remaining: 5 };
      } else {
        console.log('Successfully created attempts record:', newRecord);
        attemptsData = { attempts_remaining: newRecord.attempts_remaining };
      }
    } else if (attemptsError) {
      console.log('Unexpected error checking attempts:', attemptsError);
      // Продолжаем без ограничения попыток
      attemptsData = { attempts_remaining: 5 };
    }

    // Нормализуем значение попыток (убеждаемся, что это число)
    const currentAttempts = typeof attemptsData?.attempts_remaining === 'number' && isFinite(attemptsData.attempts_remaining)
      ? attemptsData.attempts_remaining
      : 5;

    console.log('Normalized current attempts:', currentAttempts);

    if (currentAttempts <= 0) {
      return NextResponse.json({
        error: 'Превышен лимит бесплатных анализов. Вы можете сделать только 5 бесплатных анализов.'
      }, { status: 429 });
    }

    const { videoUrl } = await request.json();
    console.log('Video URL:', videoUrl);

    if (!videoUrl) {
      return NextResponse.json({ error: 'videoUrl is required' }, { status: 400 });
    }

    // Уменьшаем счетчик попыток сразу после получения корректного URL и проверки прав доступа
    const newAttemptsRemaining = currentAttempts - 1;
    console.log('Decrementing attempts from', currentAttempts, 'to', newAttemptsRemaining);
    const { error: decrementError } = await supabaseUser
      .from('user_free_attempts')
      .update({
        attempts_remaining: newAttemptsRemaining,
        updated_at: new Date().toISOString()
      })
      .eq('user_id', user.id);

    if (decrementError) {
      console.log('Error decrementing attempts:', decrementError);
      // Продолжаем выполнение несмотря на ошибку уменьшения счетчика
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

    console.log('Summary generated, length:', summary.length, 'attempts remaining:', newAttemptsRemaining);

    return NextResponse.json({
      summary,
      attemptsRemaining: newAttemptsRemaining
    });
  } catch (error) {
    console.error('Error in summarize API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
