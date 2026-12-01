import { NextResponse } from 'next/server'
import { createAdminClient, runBackupForAllShops } from '@/lib/backup'
import { errorMessage } from '@/lib/api-error'

export const dynamic = 'force-dynamic'

/**
 * GET /api/cron/backup
 * النسخ الاحتياطي الأسبوعي التلقائي — يُستدعى من Vercel Cron
 * (انظر vercel.json: كل أحد 02:00).
 *
 * الحماية: ترويسة Authorization: Bearer <CRON_SECRET>
 * (يضبطها Vercel تلقائيًا من متغير البيئة CRON_SECRET).
 * بدون الترويسة الصحيحة يرفض الطلب — لا جلسة مستخدم مطلوبة.
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) {
    return NextResponse.json(
      { error: 'CRON_SECRET غير مضبوط في متغيرات البيئة.' },
      { status: 500 },
    )
  }

  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'غير مصرّح.' }, { status: 401 })
  }

  try {
    const adminClient = createAdminClient()
    const result = await runBackupForAllShops(adminClient)
    return NextResponse.json({ ok: true, backup: result })
  } catch (error) {
    const message = errorMessage(error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
