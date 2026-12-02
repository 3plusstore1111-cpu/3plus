import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/backup'
import { runAutoCloseForAllShops } from '@/lib/auto-close'
import { errorMessage } from '@/lib/api-error'

export const dynamic = 'force-dynamic'

/**
 * GET /api/cron/auto-close
 * التقفيل اليومي التلقائي — يُستدعى من Vercel Cron
 * (انظر vercel.json: يوميًا 21:55 UTC = 23:55 بتوقيت القاهرة شتاءً).
 *
 * لكل محل حدد موعد تقفيل (shops.closing_time)، يُقفَّل تلقائيًا كل يوم
 * مضى موعد تقفيله وفيه حركات وماله سجل تقفيل، فيُرحَّل رصيده رصيدًا
 * افتتاحيًا لليوم الجديد. يومٌ مقفل يدويًا لا يُعاد تقفيله.
 *
 * الحماية: إن كان CRON_SECRET مضبوطًا في متغيرات البيئة، يلزم
 * ترويسة Authorization: Bearer <CRON_SECRET> (يرسلها Vercel تلقائيًا
 * مع استدعاءات الكرون). وإن لم يكن مضبوطًا بعد، يعمل الكرون بدونه —
 * والعملية آمنة بطبيعتها: تُنشئ فقط سجلات تقفيل ناقصة لأيام مضى
 * موعد تقفيلها، ولا تحرّك مالًا ولا تمسح شيئًا ولا تعيد تقفيل يوم.
 * (ضبط CRON_SECRET في Vercel يحمي هذا المسار ومسار النسخ
 * الاحتياطي الأسبوعي معًا.)
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim()
  if (cronSecret) {
    const authHeader = request.headers.get('authorization')
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'غير مصرّح.' }, { status: 401 })
    }
  }

  try {
    const adminClient = createAdminClient()
    const result = await runAutoCloseForAllShops(adminClient)
    return NextResponse.json({ ok: true, autoClose: result })
  } catch (error) {
    const message = errorMessage(error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
