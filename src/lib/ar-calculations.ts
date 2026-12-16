import { addUtcDays } from "@/lib/utc-date";

export const AR_AGING_BUCKETS = ["Current", "1–30 days", "31–60 days", "61+ days"] as const;
export type ArAgingBucket = (typeof AR_AGING_BUCKETS)[number];

export const DUNNING_REMINDER_WINDOWS = [
  { key: "before_due", dueDateOffset: 3, label: "will be due in 3 days" },
  { key: "due_date", dueDateOffset: 0, label: "is due today" },
  { key: "7_days_overdue", dueDateOffset: -7, label: "is 7 days overdue" },
  { key: "14_days_overdue", dueDateOffset: -14, label: "is 14 days overdue" },
] as const;

export type DunningReminderWindow = (typeof DUNNING_REMINDER_WINDOWS)[number];

export function getAgingBucket(daysPastDue: number): ArAgingBucket {
  if (!Number.isInteger(daysPastDue)) {
    throw new Error("Invoice aging must use a whole number of days.");
  }
  if (daysPastDue <= 0) {
    return "Current";
  }
  if (daysPastDue <= 30) {
    return "1–30 days";
  }
  if (daysPastDue <= 60) {
    return "31–60 days";
  }
  return "61+ days";
}

export function calculateBalanceDueCents(
  totalCents: number | bigint,
  paidCents: number | bigint,
  creditsCents: number | bigint,
): bigint {
  for (const amount of [totalCents, paidCents, creditsCents]) {
    if (typeof amount === "number" && !Number.isSafeInteger(amount)) {
      throw new Error("Invoice cents must be safe integers.");
    }
  }

  const balanceDue =
    BigInt(totalCents) - BigInt(paidCents) - BigInt(creditsCents);
  return balanceDue > BigInt(0) ? balanceDue : BigInt(0);
}

export function getDunningReminderWindow(
  today: string,
  dueDate: string,
): DunningReminderWindow | undefined {
  return DUNNING_REMINDER_WINDOWS.find(
    (window) => addUtcDays(today, window.dueDateOffset) === dueDate,
  );
}
