/**
 * التقفيل اليومي التلقائي.
 *
 * الفكرة: إن لم يضغط صاحب المحل "تقفيل اليوم"، وحان موعد التقفيل
 * (shops.closing_time) لذلك اليوم، يُقفَّل اليوم تلقائيًا من Vercel Cron
 * (انظر vercel.json + src/app/api/cron/auto-close/route.ts)، فيُرحَّل
 * رصيد التقفيل رصيدًا افتتاحيًا لليوم الجديد.
 *
 * القواعد:
 * - يُقفَّل فقط يومٌ مضى (قبل اليوم بتوقيت القاهرة) وفيه حركات
 *   (تحصيل/تكاليف/مصاريف/خسائر) وماله سجل تقفيل بعد. اليوم
 *   الحالي لا يُقفَّل أبدًا مهما كان موعد التقفيل: لو الموعد
 *   05:00 مثلًا، تقفيل اليوم الساعة 8 الصبح يقفل يومًا لسه
 *   بيبدأ، وصاحب المحل يلاقي يومه الجديد مقفلًا من أوله.
 *   موعد التقفيل يبقى إعداد المحل (وجوده = تفعيل التقفيل
 *   التلقائي)، والتقفيل الفعلي يجري بعد منتصف الليل لليوم
 *   الذي مضى، فيبدأ اليوم الجديد برصيد تقفيل امبارح.
 * - يومٌ بلا حركات لا يحتاج سجلًا — رصيده الافتتاحي هو نفسه رصيد
 *   آخر يوم مقفل، وصفحة التقفيل تحسبه كذلك أصلًا.
 * - يومٌ مقفل يدويًا لا يُعاد تقفيله أبدًا.
 * - الأيام الناقصة تُقفَّل بالترتيب من الأقدم للأحدث، فيبقى رصيد
 *   الافتتاح لكل يوم = رصيد تقفيل اليوم الذي قبله (نفس معادلات
 *   صفحة التقفيل اليومي: صافي الربح = المحصَّل − القطع − الشغل
 *   − المصاريف − الخسائر، والخسائر تشمل المرتجعات).
 * - كل التواريخ بتوقيت القاهرة (Africa/Cairo)، لأن يوم المحل
 *   هو يوم القاهرة لا يوم UTC.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Closing, Transaction } from "./types";

const CAIRO_TZ = "Africa/Cairo";

const cairoDateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: CAIRO_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const cairoTimeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: CAIRO_TZ,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** تاريخ لحظة ما بتوقيت القاهرة بصيغة YYYY-MM-DD */
export function cairoToday(date = new Date()): string {
  return cairoDateFmt.format(date);
}

/** وقت لحظة ما بتوقيت القاهرة بصيغة HH:MM */
export function cairoTime(date = new Date()): string {
  return cairoTimeFmt.format(date);
}

/** تاريخ حركة (created_at) بتوقيت القاهرة */
export function cairoDateOf(iso: string): string {
  return cairoDateFmt.format(new Date(iso));
}

/**
 * تاريخ العمل للحظة ما حسب موعد تقفيل المحل.
 * لو موعد التقفيل فجرًا (قبل الظهر) فاليوم يمتد لبعد منتصف
 * الليل: محل يشتغل من 2 الضهر لـ 5 الفجر يومه ينتهي 5 الفجر،
 * وحركات ما بعد منتصف الليل وقبل 5 تُحسب في اليوم السابق،
 * وبعد 5 يبدأ يوم جديد نهائي بمقبوضات صفر. لو موعد التقفيل
 * بعد الظهر (محل نهاري) أو غير محدد، فاليوم هو اليوم الميلادي
 * بتوقيت القاهرة.
 */
export function businessDateOf(
  iso: string,
  closingTime: string | null,
): string {
  const d = new Date(iso);
  const date = cairoDateFmt.format(d);
  if (
    !closingTime ||
    !/^\d{2}:\d{2}$/.test(closingTime) ||
    closingTime >= "12:00"
  )
    return date;
  return cairoTimeFmt.format(d) < closingTime ? addDays(date, -1) : date;
}

/** يوم العمل الحالي للمحل */
export function businessToday(
  closingTime: string | null,
  now = new Date(),
): string {
  return businessDateOf(now.toISOString(), closingTime);
}

/** أضف عدد أيام لتاريخ YYYY-MM-DD */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export interface DaySums {
  collected: number;
  partsCost: number;
  labourCost: number;
  expenses: number;
  losses: number;
}

/** مجاميع يوم من حركاته — نفس معادلات صفحة التقفيل اليومي */
export function sumDay(txs: Transaction[]): DaySums {
  const sum = (type: string) =>
    txs
      .filter((x) => x.type === type)
      .reduce((s, x) => s + Number(x.amount || 0), 0);
  return {
    collected: sum("income"),
    partsCost: sum("parts"),
    labourCost: sum("labour"),
    expenses: sum("expense"),
    losses: sum("loss") + sum("refund"),
  };
}

export interface ClosingDraft {
  date: string;
  opening_balance: number;
  collected: number;
  parts_cost: number;
  labour_cost: number;
  expenses: number;
  losses: number;
  net_profit: number;
  closing_balance: number;
}

/**
 * احسب مسودات التقفيل الناقصة لمحل واحد.
 * `existing`: صفوف closings الحالية. `txs`: كل حركات المحل.
 * `closingTime`: موعد التقفيل "HH:MM". `now`: اللحظة الحالية.
 * ترجع `drafts`: أيام مستحقة بلا سجل (تُنشأ)، و`updates`: أيام لها
 * سجل لكن مجاميعه قديمة (مثلًا سجل أُنشئ عند تعديل الرصيد الافتتاحي
 * في منتصف اليوم ثم جاءت حركات بعده) — يُحدَّث مع الحفاظ على
 * الرصيد الافتتاحي المحفوظ كما هو (قد يكون تعديلًا يدويًا).
 */
export function computeMissingClosings(
  existing: Closing[],
  txs: Transaction[],
  closingTime: string,
  now = new Date(),
): { drafts: ClosingDraft[]; updates: ClosingDraft[] } {
  const empty = { drafts: [], updates: [] };
  if (!/^\d{2}:\d{2}$/.test(closingTime)) return empty;

  const today = businessToday(closingTime, now);
  // يوم العمل الحالي لا يُقفَّل أبدًا — يُقفَّل فقط ما مضى قبله.
  // لمحل يقفل 5 الفجر: الساعة 8 الصبح يوم امبارح انتهى ويُقفَّل،
  // والساعة 2 الفجر لسه في يوم امبارح فلا يُقفَّل.
  const lastCloseable = addDays(today, -1);

  const byDate = new Map<string, Transaction[]>();
  for (const tx of txs) {
    const d = businessDateOf(tx.created_at, closingTime);
    const arr = byDate.get(d) ?? [];
    arr.push(tx);
    byDate.set(d, arr);
  }
  const txDates = [...byDate.keys()].sort();
  if (txDates.length === 0) return empty;

  const start = txDates[0];
  if (start > lastCloseable) return empty;

  const existingByDate = new Map(existing.map((c) => [c.date, c]));

  // الرصيد الافتتاحي لبداية المشي = رصيد تقفيل آخر يوم مقفل قبلها
  const before = existing
    .filter((c) => c.date < start)
    .sort((a, b) => a.date.localeCompare(b.date));
  let running =
    before.length > 0 ? Number(before[before.length - 1].closing_balance) : 0;

  const drafts: ClosingDraft[] = [];
  const updates: ClosingDraft[] = [];
  let d = start;
  while (d <= lastCloseable) {
    const ex = existingByDate.get(d);
    const dayTxs = byDate.get(d);
    const s = dayTxs ? sumDay(dayTxs) : null;
    if (ex) {
      // سجل موجود: حدّث مجاميعه إن كانت قديمة، مع الحفاظ على
      // الرصيد الافتتاحي المحفوظ (قد يكون تعديلًا يدويًا).
      const storedOpening = Number(ex.opening_balance);
      const net = s
        ? s.collected - s.partsCost - s.labourCost - s.expenses - s.losses
        : 0;
      const closingBal = storedOpening + net;
      const stale =
        Number(ex.collected) !== (s?.collected ?? 0) ||
        Number(ex.parts_cost) !== (s?.partsCost ?? 0) ||
        Number(ex.labour_cost) !== (s?.labourCost ?? 0) ||
        Number(ex.expenses) !== (s?.expenses ?? 0) ||
        Number(ex.losses) !== (s?.losses ?? 0) ||
        Number(ex.closing_balance) !== closingBal;
      if (stale) {
        updates.push({
          date: d,
          opening_balance: storedOpening,
          collected: s?.collected ?? 0,
          parts_cost: s?.partsCost ?? 0,
          labour_cost: s?.labourCost ?? 0,
          expenses: s?.expenses ?? 0,
          losses: s?.losses ?? 0,
          net_profit: net,
          closing_balance: closingBal,
        });
      }
      running = closingBal;
    } else if (dayTxs && dayTxs.length > 0) {
      // يوم بلا حركات لا يُقفَّل: لو المحل مشتغلش في يوم، مفيش
      // تقفيل له، والرصيد يترحل من آخر يوم مقفل كما هو.
      const s2 = sumDay(dayTxs);
      const net =
        s2.collected - s2.partsCost - s2.labourCost - s2.expenses - s2.losses;
      const closingBalance = running + net;
      drafts.push({
        date: d,
        opening_balance: running,
        collected: s2.collected,
        parts_cost: s2.partsCost,
        labour_cost: s2.labourCost,
        expenses: s2.expenses,
        losses: s2.losses,
        net_profit: net,
        closing_balance: closingBalance,
      });
      running = closingBalance;
    }
    d = addDays(d, 1);
  }
  return { drafts, updates };
}

/**
 * الرصيد الافتتاحي لليوم الحالي كما يجب أن يظهر في صفحة التقفيل:
 * رصيد تقفيل آخر يوم مقفل + صافي أي أيام مضت بعدها ولم تُقفَّل
 * بعد (التقفيل التلقائي قد لا يكون جرى بعد). بهذا يبدأ اليوم
 * الجديد دائمًا بالرصيد الصحيح، ولا يظهر صفرًا لمجرد أن تقفيل
 * امبارح لم يُكتب بعد. نفس منطق ترحيل التقفيل التلقائي، فيتفق
 * الرقم المعروض مع ما سيُحفظ عند تقفيل اليوم.
 */
export function openingForToday(
  closings: Closing[],
  txs: Transaction[],
  today: string,
  closingTime: string | null,
): number {
  const prev = closings
    .filter((c) => c.date < today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1);
  let opening = prev ? Number(prev.closing_balance) : 0;
  const from = prev ? prev.date : "";
  const byDate = new Map<string, Transaction[]>();
  for (const tx of txs) {
    const d = businessDateOf(tx.created_at, closingTime);
    if (d >= today || d <= from) continue;
    const arr = byDate.get(d) ?? [];
    arr.push(tx);
    byDate.set(d, arr);
  }
  for (const dayTxs of byDate.values()) {
    const s = sumDay(dayTxs);
    opening +=
      s.collected - s.partsCost - s.labourCost - s.expenses - s.losses;
  }
  return opening;
}

export interface AutoCloseShopResult {
  shop: string;
  closingTime: string;
  closed: string[];
  updated: string[];
}

export interface AutoCloseResult {
  atCairo: string;
  shops: AutoCloseShopResult[];
  closedTotal: number;
  updatedTotal: number;
}

/** شغّل التقفيل التلقائي لكل المحلات التي حددت موعد تقفيل */
export async function runAutoCloseForAllShops(
  admin: SupabaseClient,
): Promise<AutoCloseResult> {
  const { data: shops, error: shopsError } = await admin
    .from("shops")
    .select("id, name, closing_time")
    .not("closing_time", "is", null);
  if (shopsError) throw new Error(shopsError.message);

  const results: AutoCloseShopResult[] = [];
  let closedTotal = 0;
  let updatedTotal = 0;

  for (const shop of (shops ?? []) as {
    id: string;
    name: string | null;
    closing_time: string | null;
  }[]) {
    const closingTime = String(shop.closing_time ?? "");
    if (!/^\d{2}:\d{2}$/.test(closingTime)) continue;

    const [{ data: closings, error: closingsError }, { data: txs, error: txsError }] =
      await Promise.all([
        admin
          .from("closings")
          .select("*")
          .eq("shop_id", shop.id)
          .order("date", { ascending: true }),
        admin
          .from("transactions")
          .select("*")
          .eq("shop_id", shop.id)
          .order("created_at", { ascending: true })
          .limit(10000),
      ]);
    if (closingsError) throw new Error(closingsError.message);
    if (txsError) throw new Error(txsError.message);

    const { drafts, updates } = computeMissingClosings(
      (closings as Closing[]) ?? [],
      (txs as Transaction[]) ?? [],
      closingTime,
    );
    for (const draft of drafts) {
      const { error } = await admin
        .from("closings")
        .upsert({ shop_id: shop.id, ...draft }, { onConflict: "shop_id,date" });
      if (error) throw new Error(error.message);
    }
    for (const update of updates) {
      const { error } = await admin
        .from("closings")
        .upsert({ shop_id: shop.id, ...update }, { onConflict: "shop_id,date" });
      if (error) throw new Error(error.message);
    }
    closedTotal += drafts.length;
    updatedTotal += updates.length;
    results.push({
      shop: shop.name ?? shop.id,
      closingTime,
      closed: drafts.map((d) => d.date),
      updated: updates.map((d) => d.date),
    });
  }

  const now = new Date();
  return {
    atCairo: `${cairoToday(now)} ${cairoTime(now)}`,
    shops: results,
    closedTotal,
    updatedTotal,
  };
}
