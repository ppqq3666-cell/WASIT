import type { Database } from "@/integrations/supabase/types";

export type ListingStatus = Database["public"]["Enums"]["listing_status"];
export type DealStatus = Database["public"]["Enums"]["deal_status"];
export type Tone = "ok" | "warn" | "bad" | "muted";

const numberFormat = new Intl.NumberFormat("en-US");

export function formatIQD(amount: number): string {
  return `${numberFormat.format(amount)} د.ع`;
}

/** App commission in dinars for a deal price, rounded to the nearest dinar. */
export function calcCommission(priceIqd: number, percent: number): number {
  return Math.round((priceIqd * percent) / 100);
}

/** The commission is taken from the seller: the buyer pays the listed price. */
export function sellerNet(priceIqd: number, commissionIqd: number): number {
  return priceIqd - commissionIqd;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("ar-IQ-u-nu-latn", {
    timeZone: "Asia/Baghdad",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const LISTING_STATUS: Record<ListingStatus, { label: string; tone: Tone }> = {
  pending: { label: "قيد المراجعة", tone: "warn" },
  approved: { label: "منشور", tone: "ok" },
  rejected: { label: "مرفوض", tone: "bad" },
  suspended: { label: "موقوف", tone: "bad" },
  reserved: { label: "محجوز لصفقة", tone: "warn" },
  sold: { label: "مباع", tone: "muted" },
};

export const DEAL_STATUS: Record<DealStatus, { label: string; tone: Tone }> = {
  awaiting_payment: { label: "بانتظار الدفع", tone: "warn" },
  payment_submitted: { label: "الدفع قيد التأكيد", tone: "warn" },
  paid: { label: "تم تأكيد الدفع", tone: "ok" },
  delivered: { label: "تم التسليم", tone: "ok" },
  completed: { label: "مكتملة", tone: "ok" },
  cancelled: { label: "ملغاة", tone: "muted" },
  disputed: { label: "عليها شكوى", tone: "bad" },
  refunded: { label: "مُسترجعة", tone: "muted" },
};

export const DEAL_STEPS: DealStatus[] = [
  "awaiting_payment",
  "payment_submitted",
  "paid",
  "delivered",
  "completed",
];

export function errorText(message: string | undefined): string {
  if (!message) return "حدث خطأ، حاول مرة أخرى";
  if (/row-level security|permission denied/i.test(message)) return "غير مصرح بهذه العملية";
  if (/Invalid login credentials/i.test(message)) return "البريد أو كلمة المرور غير صحيحة";
  if (/Email not confirmed/i.test(message)) return "أكّد بريدك الإلكتروني أولاً من الرسالة المرسلة إليك";
  if (/already registered/i.test(message)) return "هذا البريد مسجّل مسبقاً";
  if (/Password should be/i.test(message)) return "كلمة المرور ضعيفة، استخدم 6 أحرف على الأقل";
  if (/session missing/i.test(message)) return "الرابط غير صالح أو منتهي، اطلب رابطاً جديداً";
  return message;
}
