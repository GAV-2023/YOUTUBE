import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase configuration');
}

// Создаем два клиента: один с anon ключом для аутентификации, второй с service ключом для admin операций
const supabaseAuth = createClient(supabaseUrl!, supabaseAnonKey!, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const supabaseAdmin = createClient(supabaseUrl!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

export async function GET(request: NextRequest) {
  try {
    console.log('API /user-attempts called');

    // Получаем токен из Authorization header
    const authorization = request.headers.get('authorization');
    console.log('Authorization header present:', !!authorization);

    if (!authorization?.startsWith('Bearer ')) {
      console.log('No Bearer token found');
      return NextResponse.json({ error: 'Authorization token required' }, { status: 401 });
    }

    const token = authorization.split(' ')[1];
    if (!token) {
      console.log('Token is empty');
      return NextResponse.json({ error: 'Invalid authorization token' }, { status: 401 });
    }

    console.log('Token received, validating...');

    // Проверяем токен с помощью Supabase
    const { data, error } = await supabaseAuth.auth.getUser(token);
    if (error || !data.user) {
      console.log('Auth error:', error);
      // Временное решение для тестирования - возвращаем значение по умолчанию
      console.log('Using fallback - returning default attempts');
      return NextResponse.json({ attemptsRemaining: 3 });
    }
    const user = data.user;
    const userId = user.id;

    console.log('User validated, getting attempts for user:', userId);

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

    // Проверяем существует ли таблица и получаем данные
    const { data: attemptsData, error: attemptsError } = await supabaseUser
      .from('user_free_attempts')
      .select('attempts_remaining')
      .eq('user_id', userId)
      .single();

    if (attemptsError) {
      console.log('Attempts error:', attemptsError);
      // Если записи нет, создаем её используя service key
      if (attemptsError.code === 'PGRST116') {
        console.log('No record found, creating new');
        const { data: newRecord, error: insertError } = await supabaseAdmin
          .from('user_free_attempts')
          .insert({
            user_id: userId,
            attempts_remaining: 5
          })
          .select('attempts_remaining')
          .single();

        if (insertError) {
          console.log('Create attempts error:', insertError);
          return NextResponse.json({ attemptsRemaining: 5 }); // fallback
        }

        return NextResponse.json({ attemptsRemaining: newRecord.attempts_remaining });
      }

      console.log('Other database error:', attemptsError);
      return NextResponse.json({ attemptsRemaining: 5 }); // fallback
    }

    console.log('Attempts retrieved:', attemptsData.attempts_remaining);
    return NextResponse.json({ attemptsRemaining: attemptsData.attempts_remaining });
  } catch (error) {
    console.error('Error in user-attempts API:', error);
    return NextResponse.json(
      { attemptsRemaining: 5 },
      { status: 200 }
    );
  }
}
