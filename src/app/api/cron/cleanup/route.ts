import { createServerSupabaseClient } from '@/lib/supabase/server';
import { NextRequest, NextResponse } from 'next/server';

// This endpoint should be called by a cron job (Vercel Cron, pg_cron, or external cron)
// It runs the scheduled cleanup functions for auto-checkout and data cleanup

export async function POST(request: NextRequest) {
  // Verify cron secret
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    console.error('CRON_SECRET not configured');
    return NextResponse.json({ error: 'Cron not configured' }, { status: 500 });
  }

  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const supabase = createServerSupabaseClient();

  try {
    console.log('Starting scheduled cleanup job...');
    const startTime = Date.now();

    // Run the scheduled cleanup function (auto-checkout + data cleanup)
    const { error } = await supabase.rpc('run_scheduled_cleanup');

    if (error) {
      console.error('Scheduled cleanup error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const duration = Date.now() - startTime;
    console.log(`Scheduled cleanup completed in ${duration}ms`);

    return NextResponse.json({
      success: true,
      message: 'Scheduled cleanup completed',
      durationMs: duration,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Cron job error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Also support GET for testing
export async function GET(request: NextRequest) {
  return POST(request);
}