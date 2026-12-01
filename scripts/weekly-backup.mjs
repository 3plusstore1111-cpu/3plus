#!/usr/bin/env node
/**
 * 3PLUS — النسخ الاحتياطي الأسبوعي (Node بدون اعتماديات خارجية، fetch فقط).
 *
 * يصدّر كل محل إلى ملف JSON في:
 *   <BACKUP_DIR>/YYYY-MM-DD/shop-<id>.json
 * مع ملف manifest.json يلخّص النسخة.
 *
 * متغيرات البيئة:
 *   NEXT_PUBLIC_SUPABASE_URL     رابط مشروع Supabase
 *   SUPABASE_SERVICE_ROLE_KEY    مفتاح service_role (سري — لا يشارك أبدًا)
 *   BACKUP_DIR                   مجلد النسخ (افتراضي ./backups)
 *
 * التشغيل:
 *   node scripts/weekly-backup.mjs
 *   npm run backup
 *   bash scripts/backup.sh
 *
 * يقرأ متغيرات البيئة من process.env، وإن لم توجد يحاول تحميل ملف .env
 * من مجلد المشروع (نفس مجلد package.json).
 */

import { mkdir, writeFile } from 'node:fs/promises'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// ---------- تحميل .env (بسيط، بدون مكتبات) ----------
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

// ---------- الإعدادات ----------
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY
const BACKUP_DIR = process.env.BACKUP_DIR || path.join(projectDir, 'backups')

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error(
    'خطأ: اضبط NEXT_PUBLIC_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY في البيئة أو في ملف .env',
  )
  process.exit(1)
}

const TABLES_WITH_SHOP_ID = [
  'cash_accounts',
  'inventory_items',
  'repairs',
  'transactions',
  'closings',
  'tickets',
  'subscriptions',
  'activity_log',
  'losses',
]

// ---------- REST helpers ----------
const headers = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  'Content-Type': 'application/json',
}

async function restGet(table, query) {
  const url = `${SUPABASE_URL}/rest/v1/${table}?${query}`
  const res = await fetch(url, { headers })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(`REST ${table} فشل (${res.status}): ${text.slice(0, 200)}`)
  }
  return res.json()
}

// ---------- النسخ الاحتياطي ----------
async function backupShop(shop) {
  const shopId = shop.id
  const payload = {
    version: 1,
    exported_at: new Date().toISOString(),
    shop,
  }

  for (const table of TABLES_WITH_SHOP_ID) {
    payload[table] = await restGet(
      table,
      `shop_id=eq.${encodeURIComponent(shopId)}&select=*&order=created_at.asc`,
    )
  }

  // repair_parts بلا عمود shop_id — تُجلب عبر معرّفات الصيانات
  const repairIds = (payload.repairs || []).map((r) => r.id)
  if (repairIds.length > 0) {
    const inList = repairIds.map((id) => encodeURIComponent(id)).join(',')
    payload.repair_parts = await restGet(
      'repair_parts',
      `repair_id=in.(${inList})&select=*&order=created_at.asc`,
    )
  } else {
    payload.repair_parts = []
  }

  return payload
}

async function main() {
  const today = new Date().toISOString().slice(0, 10)
  const outDir = path.join(BACKUP_DIR, today)
  await mkdir(outDir, { recursive: true })

  const shops = await restGet('shops', 'select=id,name&order=created_at.asc')
  console.log(`وجد ${shops.length} محل — بدء النسخ الاحتياطي إلى ${outDir}`)

  const manifest = {
    generated_at: new Date().toISOString(),
    total_shops: shops.length,
    succeeded: 0,
    failed: 0,
    shops: [],
  }

  for (const shop of shops) {
    const fileName = `shop-${shop.id}.json`
    try {
      const payload = await backupShop(shop)
      await writeFile(
        path.join(outDir, fileName),
        JSON.stringify(payload, null, 2),
        'utf8',
      )
      const counts = {}
      for (const table of [...TABLES_WITH_SHOP_ID, 'repair_parts']) {
        counts[table] = (payload[table] || []).length
      }
      manifest.succeeded += 1
      manifest.shops.push({
        shop_id: shop.id,
        shop_name: shop.name,
        file: fileName,
        ok: true,
        exported_at: payload.exported_at,
        counts,
      })
      console.log(`✓ ${shop.name} (${shop.id}) — تم`)
    } catch (err) {
      manifest.failed += 1
      manifest.shops.push({
        shop_id: shop.id,
        shop_name: shop.name,
        file: fileName,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      })
      console.error(`✗ ${shop.name} (${shop.id}) — فشل: ${err.message}`)
    }
  }

  await writeFile(
    path.join(outDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8',
  )
  console.log(
    `انتهى: نجح ${manifest.succeeded} / فشل ${manifest.failed} — الملخص في ${path.join(outDir, 'manifest.json')}`,
  )
  process.exit(manifest.failed > 0 ? 1 : 0)
}

main().catch((err) => {
  console.error('فشل النسخ الاحتياطي:', err)
  process.exit(1)
})
