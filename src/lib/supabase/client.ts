import { createBrowserClient } from '@supabase/ssr'

/**
 * عميل Supabase للمتصفح (Client Components).
 * يستخدم مفتاح anon العام فقط — الحماية الحقيقية عبر RLS في قاعدة البيانات.
 */

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    throw new Error(
      'متغيرات بيئة Supabase مفقودة: اضبط NEXT_PUBLIC_SUPABASE_URL و NEXT_PUBLIC_SUPABASE_ANON_KEY في ملف .env (راجع .env.example).',
    )
  }
  return createBrowserClient(url, anonKey)
}
