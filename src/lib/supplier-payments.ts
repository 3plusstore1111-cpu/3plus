// توزيع دفعات الموردين على بنودهم الآجلة — دوال نقية قابلة للاختبار.
//
// لماذا التوزيع محفوظ؟ الدفعة تُسجَّل حركات "تكلفة قطع" (parts)
// مرتبطة بكل صيانة، فينقص ما يتبقى دفعه عند التسليم/دفع تكلفة
// القطع (لا يُدفع المبلغ مرتين). لكن حركة القطع وحدها لا تقول
// لأي مورد كانت، فلو لصيانة واحدة قطع آجلة من موردين مختلفين
// لخُصمت الدفعة من مستحق الاثنين. لذلك يُحفظ توزيع الدفعة
// (أي صيانة وأي مبلغ) داخل حقل note في supplier_payments بصيغة
// JSON مع ملاحظة المستخدم، وحساب المستحق يخصم من بنود كل مورد
// ما وُزِّع على بنوده هو فقط وهي ما زالت آجلة.

export interface SupplierAllocation {
  repair_id: string;
  amount: number;
}

export interface DebtItemLike {
  repair_id: string;
  repair_date: string;
  amount: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** توزيع مبلغ دفعة على أقدم البنود الآجلة أولًا (FIFO) */
export function allocateSupplierPayment<T extends DebtItemLike>(
  items: T[],
  amount: number,
): SupplierAllocation[] {
  const oldestFirst = [...items].sort((a, b) =>
    a.repair_date.localeCompare(b.repair_date),
  );
  const allocations: SupplierAllocation[] = [];
  let remaining = round2(amount);
  for (const item of oldestFirst) {
    if (remaining <= 0) break;
    const alloc = round2(Math.min(remaining, Number(item.amount || 0)));
    if (alloc <= 0) continue;
    const existing = allocations.find((a) => a.repair_id === item.repair_id);
    if (existing) existing.amount = round2(existing.amount + alloc);
    else allocations.push({ repair_id: item.repair_id, amount: alloc });
    remaining = round2(remaining - alloc);
  }
  return allocations;
}

/** حفظ ملاحظة المستخدم + التوزيع في حقل note واحد */
export function encodeSupplierPaymentNote(
  userNote: string,
  allocations: SupplierAllocation[],
): string {
  return JSON.stringify({ n: userNote.trim(), a: allocations });
}

/** قراءة note: ملاحظة عادية قديمة تُرجع كما هي بلا توزيع */
export function parseSupplierPaymentNote(note: string | null | undefined): {
  userNote: string;
  allocations: SupplierAllocation[];
} {
  if (!note) return { userNote: "", allocations: [] };
  try {
    const parsed = JSON.parse(note) as {
      n?: unknown;
      a?: unknown;
    };
    if (parsed && Array.isArray(parsed.a)) {
      const allocations = parsed.a
        .filter(
          (x): x is SupplierAllocation =>
            !!x &&
            typeof x === "object" &&
            typeof (x as SupplierAllocation).repair_id === "string" &&
            Number((x as SupplierAllocation).amount) > 0,
        )
        .map((x) => ({
          repair_id: x.repair_id,
          amount: Number(x.amount),
        }));
      return {
        userNote: typeof parsed.n === "string" ? parsed.n : "",
        allocations,
      };
    }
  } catch {
    // ملاحظة نصية عادية
  }
  return { userNote: note, allocations: [] };
}

/**
 * البنود المتبقية بعد خصم التوزيعات: كل توزيع يُخصم من بنود
 * صيانته (الأقدم أولًا)، والبند المدفوع بالكامل يختفي.
 * دفعات بلا توزيع محفوظ (unallocated) تُخصم من الأقدم عمومًا.
 */
export function remainingDebtItems<T extends DebtItemLike>(
  items: T[],
  allocations: SupplierAllocation[],
  unallocated = 0,
): T[] {
  const byRepair = new Map<string, number>();
  for (const a of allocations) {
    byRepair.set(
      a.repair_id,
      round2((byRepair.get(a.repair_id) ?? 0) + a.amount),
    );
  }
  let extra = round2(unallocated);
  const oldestFirst = [...items].sort((a, b) =>
    a.repair_date.localeCompare(b.repair_date),
  );
  const result: T[] = [];
  for (const item of oldestFirst) {
    let paid = byRepair.get(item.repair_id) ?? 0;
    if (paid > 0) {
      const used = Math.min(paid, item.amount);
      paid = round2(paid - used);
      byRepair.set(item.repair_id, paid);
      const left = round2(item.amount - used);
      if (left > 0) result.push({ ...item, amount: left });
      continue;
    }
    if (extra > 0) {
      const used = Math.min(extra, item.amount);
      extra = round2(extra - used);
      const left = round2(item.amount - used);
      if (left > 0) result.push({ ...item, amount: left });
      continue;
    }
    result.push(item);
  }
  return result;
}
