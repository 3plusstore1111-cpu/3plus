// 3PLUS — الأنواع المشتركة (تطابق مخطط Supabase في supabase/migrations)

export type Role = "owner" | "shop_owner" | "employee";

export interface Profile {
  id: string;
  email: string;
  role: Role;
  shop_id: string | null;
  full_name: string | null;
  permissions: Record<string, boolean>;
  commission_type?: "none" | "percent_profit" | "percent_service" | "fixed";
  commission_value?: number;
  created_at?: string;
}

export interface Shop {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  owner_email: string | null;
  is_active: boolean;
  features: Record<string, boolean>;
  colors: { primary: string };
  template: string;
  receipt_name: string | null;
  logo_url: string | null;
  support_phone: string | null;
  support_whatsapp: string | null;
  workday_start: string | null;
  closing_time: string | null;
  subscription_end_date: string | null;
  subscription_status: string | null;
  created_at: string;
}

export type RepairStatus =
  | "new"
  | "in_progress"
  | "ready"
  | "delivered"
  | "cancelled"
  | "returned";

export interface Repair {
  id: string;
  shop_id: string;
  code: string;
  device_type: string;
  device_model: string;
  customer_name: string;
  customer_phone: string;
  contact_method: "whatsapp" | "call";
  fault_description: string;
  device_condition: string | null;
  service_price: number;
  /** الخصم على سعر الصيانة — يقلّل ما يدفعه العميل والربح معًا */
  discount: number;
  parts_cost: number;
  /** المورد الذي جاءت منه قطعة الغيار المشتراة وقتها بدون مخزون (اختياري) */
  parts_supplier_id: string | null;
  /** 'paid' = كاش/مدفوعة للمورد، 'credit' = آجل/مستحقة للمورد — لتكلفة القطع الإجمالية */
  parts_pay_status: "paid" | "credit";
  labour_cost: number;
  deposit: number;
  deposit_account_id: string | null;
  status: RepairStatus;
  warranty_months: number;
  created_by: string | null;
  /** الفني المسؤول عن الصيانة — تُحسب عمولته عليه (اختياري) */
  technician_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface RepairPart {
  id: string;
  repair_id: string;
  inventory_item_id: string | null;
  name: string;
  cost: number;
  sale_price: number;
  qty: number;
  /** 'paid' = كاش/مدفوعة للمورد، 'credit' = آجل/مستحقة للمورد */
  pay_status: "paid" | "credit";
  /** المورد الذي جاءت منه القطعة (اختياري) */
  supplier_id: string | null;
}

export interface Supplier {
  id: string;
  shop_id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  created_at: string;
}

export interface CashAccount {
  id: string;
  shop_id: string;
  name: string;
  opening_balance: number;
  is_default: boolean;
}

export type TransactionType =
  | "income"
  | "expense"
  | "transfer"
  | "loss"
  | "refund"
  | "parts"
  | "labour";

export interface Transaction {
  id: string;
  shop_id: string;
  cash_account_id: string | null;
  type: TransactionType;
  amount: number;
  description: string | null;
  repair_id: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Closing {
  id: string;
  shop_id: string;
  date: string;
  opening_balance: number;
  collected: number;
  parts_cost: number;
  labour_cost: number;
  expenses: number;
  losses: number;
  net_profit: number;
  closing_balance: number;
  created_at: string;
}

export interface InventoryItem {
  id: string;
  shop_id: string;
  name: string;
  code: string | null;
  cost_price: number;
  sale_price: number;
  quantity: number;
  low_stock_threshold: number;
}

export interface Ticket {
  id: string;
  shop_id: string | null;
  sender_name: string;
  type: string;
  message: string;
  status: "open" | "answered" | "closed";
  reply: string | null;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  shop_id: string | null;
  user_id: string | null;
  action: string;
  details: string | null;
  created_at: string;
}

export interface Subscription {
  id: string;
  shop_id: string;
  plan: string;
  start_date: string;
  end_date: string;
  status: string;
  amount: number | null;
}

export interface Loss {
  id: string;
  shop_id: string;
  description: string;
  amount: number;
  related_repair_id: string | null;
  created_at: string;
}

// مفاتيح المميزات الاختيارية (تُدار من 3PLUS Control لكل محل)
export const FEATURE_KEYS = [
  "receipts",
  "due_alerts",
  "staff",
  "opening_balance",
  "zero_balances",
  "closing_time",
  "inventory",
  "advanced_reports",
  "staff_log",
  "export_reports",
  "auto_whatsapp",
  "qr_tracking",
  "analytics",
  "customers_broadcast",
  "suppliers",
] as const;

export type FeatureKey = (typeof FEATURE_KEYS)[number];

export const FEATURE_LABELS: Record<FeatureKey, { ar: string; en: string }> = {
  receipts: { ar: "طباعة الإيصالات", en: "Receipt printing" },
  due_alerts: { ar: "تنبيهات المستحقات", en: "Due alerts" },
  staff: { ar: "إدارة الموظفين", en: "Staff management" },
  opening_balance: { ar: "إعدادات الرصيد الافتتاحي", en: "Opening balance settings" },
  zero_balances: { ar: "تصفير الأرصدة", en: "Zero balances" },
  closing_time: { ar: "إعدادات موعد التقفيل", en: "Closing time settings" },
  inventory: { ar: "المخزون", en: "Inventory" },
  advanced_reports: { ar: "التقارير المتقدمة", en: "Advanced reports" },
  staff_log: { ar: "سجل الموظفين", en: "Staff log" },
  export_reports: { ar: "تصدير التقارير", en: "Export reports" },
  auto_whatsapp: { ar: "واتساب تلقائي", en: "Auto WhatsApp" },
  qr_tracking: { ar: "تتبع الصيانة بالـ QR", en: "QR repair tracking" },
  analytics: { ar: "أكثر الأجهزة والقطع", en: "Top devices & parts" },
  customers_broadcast: { ar: "العملاء والرسائل الجماعية", en: "Customers & bulk messages" },
  suppliers: { ar: "الموردون", en: "Suppliers" },
};
