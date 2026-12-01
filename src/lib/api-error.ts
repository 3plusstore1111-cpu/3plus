/**
 * يستخرج رسالة خطأ مقروءة من أي قيمة تُرفع في catch.
 *
 * لماذا لا يكفي `error instanceof Error`؟
 * أخطاء Supabase (PostgrestError) هي plain objects وليست نسخًا من Error،
 * فالاعتماد على instanceof وحده كان يُخفي الرسالة الحقيقية
 * (مثل "Invalid API key") خلف "خطأ غير معروف".
 */
export function errorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err) return err;
  if (err && typeof err === "object") {
    const rec = err as Record<string, unknown>;
    if (typeof rec.message === "string" && rec.message) return rec.message;
    if (typeof rec.details === "string" && rec.details) return rec.details;
    try {
      const json = JSON.stringify(err);
      if (json && json !== "{}") return json.slice(0, 300);
    } catch {
      // تجاهل — نرجع الرسالة الافتراضية أدناه
    }
  }
  return "خطأ غير معروف";
}
