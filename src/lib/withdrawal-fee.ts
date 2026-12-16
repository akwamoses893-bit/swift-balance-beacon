export function calculateWithdrawalFee(amount: number) {
  const fee = Math.round(amount * 0.03 * 100) / 100;
  return {
    fee,
    totalDeducted: Math.round((amount + fee) * 100) / 100,
  };
}