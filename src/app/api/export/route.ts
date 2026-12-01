import { NextResponse } from 'next/server'
import { createClient, getUserProfile } from '@/lib/supabase/server'
import { buildShopExport } from '@/lib/export-import'
import { errorMessage } from '@/lib/api-error'

export const dynamic = 'force-dynamic'

/**
 * GET /api/export?shopId=<id>
 * يصدّر بيانات محل كامل في ملف JSON للتحميل.
 * المسموح: مالك النظام، أو مستخدم ينتمي للمحل نفسه.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const shopId = searchParams.get('shopId')
    if (!shopId) {
      return NextResponse.json({ error: 'معرّف المحل (shopId) مطلوب.' }, { status: 400 })
    }

    const profile = await getUserProfile()
    if (!profile) {
      return NextResponse.json({ error: 'غير مسجّل الدخول.' }, { status: 401 })
    }
    const allowed = profile.role === 'owner' || profile.shop_id === shopId
    if (!allowed) {
      return NextResponse.json({ error: 'غير مصرّح: هذا المحل ليس محلك.' }, { status: 403 })
    }

    const supabase = await createClient()
    const payload = await buildShopExport(supabase, shopId)

    const date = new Date().toISOString().slice(0, 10)
    const filename = `3plus-shop-${shopId}-${date}.json`

    return new Response(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (error) {
    const message = errorMessage(error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
