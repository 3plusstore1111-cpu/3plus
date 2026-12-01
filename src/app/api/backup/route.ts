import { NextResponse } from 'next/server'
import { requireOwner } from '@/lib/supabase/server'
import { createAdminClient, runBackupForAllShops } from '@/lib/backup'
import { errorMessage } from '@/lib/api-error'

export const dynamic = 'force-dynamic'

/**
 * POST /api/backup
 * يشغّل نسخًا احتياطيًا لكل المحلات ويرجع ملخص النتائج.
 * المالك فقط (3PLUS Control). يُشغَّل يدويًا من لوحة المالك؛
 * النسخ الأسبوعي التلقائي يتم عبر /api/cron/backup.
 * ملاحظة: هذا المسار يرجع الملخص فقط ولا يحفظ ملفات؛
 * حفظ الملفات يتم عبر سكريبت scripts/weekly-backup.mjs.
 */
export async function POST() {
  try {
    await requireOwner()
    const adminClient = createAdminClient()
    const result = await runBackupForAllShops(adminClient)
    return NextResponse.json({ ok: true, backup: result })
  } catch (error) {
    const message = errorMessage(error)
    const status = message.includes('غير مصرّح') || message.includes('غير مسجّل')
      ? 403
      : 500
    return NextResponse.json({ error: message }, { status })
  }
}
