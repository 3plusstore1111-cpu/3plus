import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { User } from '@supabase/supabase-js'

/**
 * عميل Supabase للسيرفر (Route Handlers و Server Components).
 * يقرأ/يكتب كوكيز الجلسة عبر next/headers.
 */

function getEnv(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    throw new Error(
      'متغيرات بيئة Supabase مفقودة: اضبط NEXT_PUBLIC_SUPABASE_URL و NEXT_PUBLIC_SUPABASE_ANON_KEY في ملف .env (راجع .env.example).',
    )
  }
  return { url, anonKey }
}

export async function createClient() {
  const { url, anonKey } = getEnv()
  const cookieStore = await cookies()

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          )
        } catch {
          // setAll يُستدعى أحيانًا من Server Component حيث الكوكيز للقراءة فقط.
          // في Route Handlers يعمل التحديث بشكل طبيعي.
        }
      },
    },
  })
}

export interface UserProfile {
  id: string
  email: string | null
  role: 'owner' | 'shop_owner' | 'employee' | string
  shop_id: string | null
  full_name: string | null
  permissions: Record<string, unknown>
  created_at: string
}

/** المستخدم الحالي من الجلسة، أو null إن لم يكن مسجّلًا الدخول. */
export async function getCurrentUser(): Promise<User | null> {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  if (error || !user) return null
  return user
}

/** صف profiles للمستخدم الحالي، أو null إن لم يكن مسجّلًا أو بلا ملف. */
export async function getUserProfile(): Promise<UserProfile | null> {
  const user = await getCurrentUser()
  if (!user) return null

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, role, shop_id, full_name, permissions, created_at')
    .eq('id', user.id)
    .single()

  if (error || !data) return null
  return data as UserProfile
}

/**
 * يتأكد أن المستخدم الحالي هو مالك النظام (role = 'owner').
 * يرمي Error إن لم يكن كذلك — تُستخدم في API routes الخاصة بـ 3PLUS Control.
 */
export async function requireOwner(): Promise<UserProfile> {
  const profile = await getUserProfile()
  if (!profile) {
    throw new Error('غير مسجّل الدخول: سجّل دخولك أولًا.')
  }
  if (profile.role !== 'owner') {
    throw new Error('غير مصرّح: هذه العملية متاحة لمالك النظام فقط.')
  }
  return profile
}
