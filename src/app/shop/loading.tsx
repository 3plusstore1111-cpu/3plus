/** مؤشر تحميل فوري عند التنقل بين صفحات المحل، حتى لا تبدو
 *  الضغطة بطيئة أثناء جلب البيانات من السيرفر. */
export default function ShopLoading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-gold" />
      <div className="text-sm text-slate-400">جاري التحميل...</div>
    </div>
  );
}
