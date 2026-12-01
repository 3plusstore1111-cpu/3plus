import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js'
import { buildShopExport, SHOP_TABLES, type ShopExport } from './export-import'

/**
 * النسخ الاحتياطي (يُشغَّل من السيرفر فقط وبعميل service_role،
 * لأن service_role يتجاوز RLS ويرى كل المحلات).
 */

/**
 * عميل إداري بمفتاح service_role — للسيرفر فقط، ولا يُرسل للمتصفح أبدًا.
 * يرمي خطأً واضحًا إن غابت متغيرات البيئة.
 */
export function createAdminClient(): SupabaseClient {
  // trim: القيم الملصوقة من لوحة Supabase قد تحوي مسافة/سطرًا زائدًا.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !serviceKey) {
    throw new Error(
      'متغيرات بيئة النسخ الاحتياطي مفقودة: اضبط NEXT_PUBLIC_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY في ملف .env (راجع .env.example).',
    )
  }
  return createSupabaseClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

export interface ShopBackupResult {
  shop_id: string
  shop_name: string
  ok: boolean
  error: string | null
  exported_at: string | null
  counts: Record<string, number>
}

export interface AllShopsBackupResult {
  generated_at: string
  total_shops: number
  succeeded: number
  failed: number
  shops: ShopBackupResult[]
}

function countRows(exp: ShopExport): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const table of SHOP_TABLES) {
    counts[table] = (exp[table] as unknown[]).length
  }
  return counts
}

/** يصدّر محلًا واحدًا كاملًا (JSON جاهز للحفظ في ملف). */
export async function runBackupForShop(
  adminClient: SupabaseClient,
  shopId: string,
): Promise<ShopExport> {
  return buildShopExport(adminClient, shopId)
}

/**
 * يصدّر كل المحلات النشطة وغير النشطة، ويرجع ملخصًا بنتيجة كل محل.
 * لا يرمي خطأً عند فشل محل واحد؛ يسجّل الفشل ويكمل الباقي.
 * (الملفات نفسها تُحفظ من المتصل: API route أو سكريبت النسخ الاحتياطي.)
 */
export async function runBackupForAllShops(
  adminClient: SupabaseClient,
): Promise<AllShopsBackupResult> {
  const { data: shops, error } = await adminClient
    .from('shops')
    .select('id, name')
    .order('created_at', { ascending: true })

  if (error) {
    throw new Error(`فشل قراءة قائمة المحلات: ${error.message}`)
  }

  const results: ShopBackupResult[] = []
  for (const shop of (shops ?? []) as { id: string; name: string }[]) {
    try {
      const exp = await buildShopExport(adminClient, shop.id)
      results.push({
        shop_id: shop.id,
        shop_name: shop.name,
        ok: true,
        error: null,
        exported_at: exp.exported_at,
        counts: countRows(exp),
      })
    } catch (err) {
      results.push({
        shop_id: shop.id,
        shop_name: shop.name,
        ok: false,
        error: err instanceof Error ? err.message : 'خطأ غير معروف',
        exported_at: null,
        counts: {},
      })
    }
  }

  return {
    generated_at: new Date().toISOString(),
    total_shops: results.length,
    succeeded: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).length,
    shops: results,
  }
}
