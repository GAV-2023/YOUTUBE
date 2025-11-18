import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error('Missing Supabase configuration');
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

export async function GET() {
  try {
    // Создаем таблицу user_free_attempts
    const { error: tableError } = await supabase.rpc('exec_sql', {
      sql: `
        CREATE TABLE IF NOT EXISTS user_free_attempts (
          id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
          user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
          attempts_remaining INTEGER DEFAULT 5 NOT NULL,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
        );

        CREATE INDEX IF NOT EXISTS user_free_attempts_user_id_idx ON user_free_attempts(user_id);

        ALTER TABLE user_free_attempts ENABLE ROW LEVEL SECURITY;

        DROP POLICY IF EXISTS "Users can view own attempts" ON user_free_attempts;
        DROP POLICY IF EXISTS "Users can update own attempts" ON user_free_attempts;
        DROP POLICY IF EXISTS "Service role can do anything" ON user_free_attempts;

        CREATE POLICY "Users can view own attempts" ON user_free_attempts
          FOR SELECT USING (auth.uid() = user_id);

        CREATE POLICY "Users can update own attempts" ON user_free_attempts
          FOR UPDATE USING (auth.uid() = user_id);

        CREATE POLICY "Service role can do anything" ON user_free_attempts
          FOR ALL USING (auth.role() = 'service_role');

        CREATE TABLE IF NOT EXISTS auth_attempts_log (
          id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
          user_email TEXT,
          action TEXT CHECK (action IN ('login', 'register', 'failed_login')),
          ip_address INET,
          user_agent TEXT,
          success BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
        );
      `
    });

    if (tableError) {
      console.error('Error creating tables:', tableError);
      return NextResponse.json({ error: 'Failed to create tables', details: tableError }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: 'Tables created successfully' });
  } catch (error) {
    console.error('Error in create-tables API:', error);
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
