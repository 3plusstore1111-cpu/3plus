import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * التصدير والاستيراد الكامل لبيانات محل واحد (ملف JSON محمول).
 * - buildShopExport: يبني كائن التصدير من كل جداول المحل.
 * - validateExportPayload: يتحقق من سلامة ملف تصدير قبل استيراده.
 * - importShopData: يستورد الملف (upsert حسب id) بالترتيب الصحيح
 *   حتى لا تكسر المفاتيح الأجنبية.
 *
 * الدوال نقية وتأخذ عميل Supabase كمعامل، فتعمل مع عميل الجلسة
 * (RLS) أو مع عميل service_role (للنسخ الاحتياطي).
 */

export const EXPORT_VERSION = 1 as const

/** جداول المحل التي تُصدَّر/تُستورَد، بالترتيب الآمن للاستيراد. */
export const SHOP_TABLES = [
  'cash_accounts',
  'inventory_items',
  'suppliers',
  'repairs',
  'repair_parts',
  'transactions',
  'closings',
  'tickets',
  'subscriptions',
  'activity_log',
  'losses',
  'supplier_payments',
  'employee_commissions',
  'notifications',
] as const

export type ShopTableName = (typeof SHOP_TABLES)[number]

/** الجداول التي تحمل عمود shop_id مباشرة (كلها ما عدا repair_parts). */
const TABLES_WITH_SHOP_ID: ShopTableName[] = [
  'cash_accounts',
  'inventory_items',
  'suppliers',
  'repairs',
  'transactions',
  'closings',
  'tickets',
  'subscriptions',
  'activity_log',
  'losses',
  'supplier_payments',
  'employee_commissions',
  'notifications',
]

/** جداول قد لا تكون موجودة قبل تحديث 0010 — غيابها لا يفشل التصدير.
 *  (notification_reads و push_subscriptions لا تُصدَّر: حالة قراءة
 *  واشتراكات أجهزة لكل مستخدم، تُبنى من جديد تلقائيًا.) */
const OPTIONAL_TABLES: ShopTableName[] = [
  'supplier_payments',
  'employee_commissions',
  'notifications',
]

export interface ShopExport {
  version: 1
  exported_at: string
  shop: Record<string, unknown>
  cash_accounts: Record<string, unknown>[]
  inventory_items: Record<string, unknown>[]
  suppliers: Record<string, unknown>[]
  repairs: Record<string, unknown>[]
  repair_parts: Record<string, unknown>[]
  transactions: Record<string, unknown>[]
  closings: Record<string, unknown>[]
  tickets: Record<string, unknown>[]
  subscriptions: Record<string, unknown>[]
  activity_log: Record<string, unknown>[]
  losses: Record<string, unknown>[]
  supplier_payments?: Record<string, unknown>[]
  employee_commissions?: Record<string, unknown>[]
  notifications?: Record<string, unknown>[]
}

export interface ImportSummary {
  shopId: string
  imported: Record<string, number>
  errors: string[]
}

type Row = Record<string, unknown>

async function fetchShopRows(
  client: SupabaseClient,
  table: ShopTableName,
  shopId: string,
): Promise<Row[]> {
  const { data, error } = await client
    .from(table)
    .select('*')
    .eq('shop_id', shopId)
    .order('created_at', { ascending: true })
  if (error) {
    if (OPTIONAL_TABLES.includes(table)) return []
    throw new Error(`فشل قراءة ${table}: ${error.message}`)
  }
  return (data ?? []) as Row[]
}

/**
 * يبني كائن التصدير الكامل لمحل واحد.
 * repair_parts تُجلب عبر معرّفات الصيانات لأنها بلا عمود shop_id.
 */
export async function buildShopExport(
  client: SupabaseClient,
  shopId: string,
): Promise<ShopExport> {
  const { data: shop, error: shopError } = await client
    .from('shops')
    .select('*')
    .eq('id', shopId)
    .single()
  if (shopError || !shop) {
    throw new Error(`المحل غير موجود: ${shopId}`)
  }

  const [cash_accounts, inventory_items, suppliers, repairs, transactions, closings, tickets, subscriptions, activity_log, losses, supplier_payments, employee_commissions, notifications] =
    await Promise.all([
      fetchShopRows(client, 'cash_accounts', shopId),
      fetchShopRows(client, 'inventory_items', shopId),
      fetchShopRows(client, 'suppliers', shopId),
      fetchShopRows(client, 'repairs', shopId),
      fetchShopRows(client, 'transactions', shopId),
      fetchShopRows(client, 'closings', shopId),
      fetchShopRows(client, 'tickets', shopId),
      fetchShopRows(client, 'subscriptions', shopId),
      fetchShopRows(client, 'activity_log', shopId),
      fetchShopRows(client, 'losses', shopId),
      fetchShopRows(client, 'supplier_payments', shopId),
      fetchShopRows(client, 'employee_commissions', shopId),
      fetchShopRows(client, 'notifications', shopId),
    ])

  // قطع الغيار المستخدمة في صيانات هذا المحل
  let repair_parts: Row[] = []
  const repairIds = repairs.map((r) => r['id']).filter((id): id is string => typeof id === 'string')
  if (repairIds.length > 0) {
    const { data, error } = await client
      .from('repair_parts')
      .select('*')
      .in('repair_id', repairIds)
      .order('created_at', { ascending: true })
    if (error) {
      throw new Error(`فشل قراءة repair_parts: ${error.message}`)
    }
    repair_parts = (data ?? []) as Row[]
  }

  return {
    version: EXPORT_VERSION,
    exported_at: new Date().toISOString(),
    shop: shop as Row,
    cash_accounts,
    inventory_items,
    suppliers,
    repairs,
    repair_parts,
    transactions,
    closings,
    tickets,
    subscriptions,
    activity_log,
    losses,
    supplier_payments,
    employee_commissions,
    notifications,
  }
}

export interface ValidationResult {
  valid: boolean
  errors: string[]
  shopId: string | null
}

/** يتحقق من بنية ملف تصدير قبل استيراده. لا يرمي أخطاء؛ يرجع النتيجة. */
export function validateExportPayload(json: unknown): ValidationResult {
  const errors: string[] = []

  if (typeof json !== 'object' || json === null || Array.isArray(json)) {
    return { valid: false, errors: ['ملف التصدير ليس كائن JSON صالحًا.'], shopId: null }
  }
  const payload = json as Record<string, unknown>

  if (payload['version'] !== EXPORT_VERSION) {
    errors.push(`إصدار ملف التصدير غير مدعوم (المتوقع ${EXPORT_VERSION}).`)
  }
  if (typeof payload['exported_at'] !== 'string') {
    errors.push('حقل exported_at مفقود أو غير صالح.')
  }

  let shopId: string | null = null
  const shop = payload['shop']
  if (typeof shop !== 'object' || shop === null || Array.isArray(shop)) {
    errors.push('حقل shop مفقود أو غير صالح.')
  } else {
    const id = (shop as Record<string, unknown>)['id']
    if (typeof id !== 'string' || id.length === 0) {
      errors.push('معرّف المحل (shop.id) مفقود في ملف التصدير.')
    } else {
      shopId = id
    }
  }

  for (const table of SHOP_TABLES) {
    const rows = payload[table]
    if (rows !== undefined && !Array.isArray(rows)) {
      errors.push(`حقل ${table} يجب أن يكون مصفوفة.`)
    }
  }

  return { valid: errors.length === 0, errors, shopId }
}

/**
 * يستورد ملف تصدير إلى محل موجود (upsert حسب id: الصف الموجود يُحدَّث
 * والجديد يُضاف). الترتيب يحترم المفاتيح الأجنبية:
 * الحسابات والمخزون أولًا، ثم الصيانات، ثم القطع، ثم باقي الجداول.
 * صفوف أي جدول تُفرض عليها shop_id الخاصة بالمحل المستهدف.
 */
export async function importShopData(
  client: SupabaseClient,
  shopId: string,
  payload: ShopExport,
): Promise<ImportSummary> {
  const summary: ImportSummary = { shopId, imported: {}, errors: [] }

  for (const table of SHOP_TABLES) {
    const rows = (payload[table] ?? []) as Row[]
    if (rows.length === 0) {
      summary.imported[table] = 0
      continue
    }

    const normalized: Row[] = TABLES_WITH_SHOP_ID.includes(table)
      ? rows.map((row) => ({ ...row, shop_id: shopId }))
      : rows

    const { error } = await client
      .from(table)
      .upsert(normalized, { onConflict: 'id' })

    if (error) {
      summary.imported[table] = 0
      summary.errors.push(`فشل استيراد ${table}: ${error.message}`)
    } else {
      summary.imported[table] = normalized.length
    }
  }

  return summary
}
