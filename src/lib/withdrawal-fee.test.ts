import { describe, it } from "node:test";
import { deepStrictEqual } from "node:assert/strict";
import { calculateWithdrawalFee } from "./withdrawal-fee";

describe("calculateWithdrawalFee", () => {
  it("applies the stated 3% processing fee", () => {
    deepStrictEqual(calculateWithdrawalFee(100), { fee: 3, totalDeducted: 103 });
  });
});