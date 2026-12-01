import { NextResponse } from 'next/server'
import { createClient, getUserProfile } from '@/lib/supabase/server'
import { errorMessage } from '@/lib/api-error'
import {
  importShopData,
  validateExportPayload,
  type ShopExport,
} from '@/lib/export-import'

export const dynamic = 'force-dynamic'

/**
 * POST /api/import
 * يستقبل JSON تصدير (من /api/export أو من نسخة احتياطية) ويستورده
 * إلى محل موجود. المسموح: مالك النظام، أو صاحب المحل نفسه.
 * الاستيراد upsert حسب id: الصف الموجود يُحدَّث والجديد يُضاف.
 */
export async function POST(request: Request) {
  try {
    const profile = await getUserProfile()
    if (!profile) {
      return NextResponse.json({ error: 'غير مسجّل الدخول.' }, { status: 401 })
    }

    let json: unknown
    try {
      json = await request.json()
    } catch {
      return NextResponse.json({ error: 'جسم الطلب ليس JSON صالحًا.' }, { status: 400 })
    }

    const validation = validateExportPayload(json)
    if (!validation.valid || !validation.shopId) {
      return NextResponse.json(
        { error: 'ملف التصدير غير صالح.', details: validation.errors },
        { status: 400 },
      )
    }

    const allowed =
      profile.role === 'owner' || profile.shop_id === validation.shopId
    if (!allowed) {
      return NextResponse.json(
        { error: 'غير مصرّح: هذا المحل ليس محلك.' },
        { status: 403 },
      )
    }

    const supabase = await createClient()
    const summary = await importShopData(
      supabase,
      validation.shopId,
      json as ShopExport,
    )

    return NextResponse.json({ ok: true, summary })
  } catch (error) {
    const message = errorMessage(error)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
