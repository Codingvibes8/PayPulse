import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateBalanceDueCents,
  getAgingBucket,
  getDunningReminderWindow,
} from "@/lib/ar-calculations";

test("aging buckets are non-overlapping at each boundary", () => {
  assert.equal(getAgingBucket(0), "Current");
  assert.equal(getAgingBucket(1), "1–30 days");
  assert.equal(getAgingBucket(30), "1–30 days");
  assert.equal(getAgingBucket(31), "31–60 days");
  assert.equal(getAgingBucket(60), "31–60 days");
  assert.equal(getAgingBucket(61), "61+ days");
});

test("dunning reminder windows match only the configured due-date offsets", () => {
  assert.equal(getDunningReminderWindow("2026-12-15", "2026-12-18")?.key, "before_due");
  assert.equal(getDunningReminderWindow("2026-12-15", "2026-12-15")?.key, "due_date");
  assert.equal(getDunningReminderWindow("2026-12-15", "2026-12-08")?.key, "7_days_overdue");
  assert.equal(getDunningReminderWindow("2026-12-15", "2026-12-01")?.key, "14_days_overdue");
  assert.equal(getDunningReminderWindow("2026-12-15", "2026-12-07"), undefined);
  assert.equal(getDunningReminderWindow("2026-12-30", "2027-01-02")?.key, "before_due");
});

test("outstanding balances use exact integer cents and never go negative", () => {
  assert.equal(calculateBalanceDueCents(120_000, 20_000, 10_000), BigInt(90_000));
  assert.equal(calculateBalanceDueCents(10_000, 8_000, 5_000), BigInt(0));
  assert.equal(
    calculateBalanceDueCents(
      BigInt("9007199254740993"),
      BigInt(1),
      BigInt(2),
    ),
    BigInt("9007199254740990"),
  );
});
