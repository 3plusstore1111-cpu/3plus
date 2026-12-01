#!/usr/bin/env node
/**
 * 3PLUS — استعادة نسخة احتياطية من ملف JSON.
 *
 * يقرأ ملف تصدير (من /api/export أو من scripts/weekly-backup.mjs)
 * ويستعيده عبر REST API الخاص بـ Supabase (upsert حسب id).
 *
 * التشغيل:
 *   node scripts/restore.mjs backups/2026-11-30/shop-<id>.json
 *   node scripts/restore.mjs <file> --shop-id <id>   (استعادة إلى محل آخر)
 *
 * متغيرات البيئة: NEXT_PUBLIC_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY
 * (تُقرأ من البيئة أو من ملف .env في مجلد المشروع).
 */

import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

function loadDotEnv(filePath) {
  if (!existsSync(filePath)) return
  const lines = readFileSync(filePath, 'utf8').split('\n')
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (process.env[key] === undefined) process.env[key] = value
  }
}

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const projectDir = path.resolve(scriptDir, '..')
loadDotEnv(path.join(projectDir, '.env'))
loadDotEnv(path.join(projectDir, '.env.local'))

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

// ترتيب الاستيراد يحترم المفاتيح الأجنبية
const IMPORT_ORDER = [
  'cash_accounts',
  'inventory_items',
  'repairs',
  'repair_parts',
  'transactions',
  'closings',
  'tickets',
  'subscriptions',
  'activity_log',
  'losses',
]
const TABLES_WITH_SHOP_ID = new Set(IMPORT_ORDER.filter((t) => t !== 'repair_parts'))

function usage() {
  console.error('الاستخدام: node scripts/restore.mjs <ملف-النسخة.json> [--shop-id <id>]')
  process.exit(1)
}

const args = process.argv.slice(2)
const fileArg = args.find((a) => !a.startsWith('--'))
const shopIdFlagIndex = args.indexOf('--shop-id')
const overrideShopId =
  shopIdFlagIndex !== -1 ? args[shopIdFlagIndex + 1] : undefined

if (!fileArg) usage()
if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error(
    'خطأ: اضبط NEXT_PUBLIC_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY في البيئة أو في ملف .env',
  )
  process.exit(1)
}

const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  'Content-Type': 'application/json',
  Prefer: 'resolution=merge-duplicates',
}

async function restUpsert(table, rows) {
  const url = `${SUPABASE_URL}/rest/v1/${table}?on_conflict=id`
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(rows),
  })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`REST ${table} فشل (${res.status}): ${text.slice(0, 300)}`)
  }
}

async function main() {
  const payload = JSON.parse(readFileSync(fileArg, 'utf8'))

  if (payload.version !== 1 || !payload.shop || typeof payload.shop.id !== 'string') {
    console.error('خطأ: الملف ليس تصدير 3PLUS صالحًا (version يجب أن يكون 1 و shop.id موجود).')
    process.exit(1)
  }

  const shopId = overrideShopId || payload.shop.id
  console.log(
    `استعادة بيانات المحل "${payload.shop.name || shopId}" إلى shop_id=${shopId} من ${fileArg}`,
  )

  // تأكد أن المحل المستهدف موجود؛ إن لم يكن، أنشئه من بيانات التصدير
  const shopCheck = await fetch(
    `${SUPABASE_URL}/rest/v1/shops?id=eq.${encodeURIComponent(shopId)}&select=id`,
    { headers },
  )
  const existing = await shopCheck.json()
  if (existing.length === 0) {
    const shopRow = { ...payload.shop, id: shopId }
    await restUpsert('shops', [shopRow])
    console.log('✓ أُنشئ المحل المستهدف من بيانات التصدير')
  }

  const summary = {}
  for (const table of IMPORT_ORDER) {
    const rows = payload[table] || []
    if (rows.length === 0) {
      summary[table] = 0
      continue
    }
    const normalized = TABLES_WITH_SHOP_ID.has(table)
      ? rows.map((row) => ({ ...row, shop_id: shopId }))
      : rows
    await restUpsert(table, normalized)
    summary[table] = normalized.length
    console.log(`✓ ${table}: ${normalized.length} صف`)
  }

  console.log('اكتملت الاستعادة:', JSON.stringify(summary))
}

main().catch((err) => {
  console.error('فشلت الاستعادة:', err.message || err)
  process.exit(1)
})
