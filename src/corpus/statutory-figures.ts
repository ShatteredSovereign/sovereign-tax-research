/**
 * TY2025/TY2026 statutory figures sourced from the Finance statutory truth pack.
 * OBBBA (P.L. 119-21) changed TY2025 amounts after Rev. Proc. 2024-40. CPA REVIEW ITEM.
 * Units in the truth pack are integer cents and parts-per-million.
 */

/** Integer-cent money amount from the statutory truth pack. */
export type Cents = number;

const CENTS_PER_DOLLAR = 100;
const PPM_PER_PERCENT = 10_000;

/** Format integer cents as a USD amount with grouping separators. */
export function formatUsdFromCents(cents: Cents): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const dollars = Math.trunc(abs / CENTS_PER_DOLLAR);
  const rem = abs % CENTS_PER_DOLLAR;
  const grouped = dollars.toLocaleString('en-US');
  return rem === 0 ? `${sign}$${grouped}` : `${sign}$${grouped}.${String(rem).padStart(2, '0')}`;
}

/** Format parts-per-million as a percent with two decimal places. */
export function formatRatePpm(ppm: number): string {
  const whole = Math.trunc(ppm / PPM_PER_PERCENT);
  const frac = Math.abs(ppm % PPM_PER_PERCENT) / 100;
  return `${whole}.${String(frac).padStart(2, '0')}%`;
}

/** Federal standard deduction for a filing status, in cents. */
export interface StandardDeductionCents {
  readonly single: Cents;
  readonly marriedFilingJointly: Cents;
  readonly headOfHousehold: Cents;
  readonly marriedFilingSeparately: Cents;
}

/** TY2025 post-OBBBA standard deduction (truth pack federal.2025). */
export const TY2025_STANDARD_DEDUCTION_CENTS: StandardDeductionCents = {
  single: 1_575_000,
  marriedFilingJointly: 3_150_000,
  headOfHousehold: 2_362_500,
  marriedFilingSeparately: 1_575_000,
};

/** TY2025 pre-OBBBA amounts originally published in Rev. Proc. 2024-40. */
export const TY2025_PRE_OBBBA_STANDARD_DEDUCTION_CENTS: StandardDeductionCents = {
  single: 1_500_000,
  marriedFilingJointly: 3_000_000,
  headOfHousehold: 2_250_000,
  marriedFilingSeparately: 1_500_000,
};

/** TY2026 standard deduction (truth pack federal.2026 / Rev. Proc. 2025-32). */
export const TY2026_STANDARD_DEDUCTION_CENTS: StandardDeductionCents = {
  single: 1_610_000,
  marriedFilingJointly: 3_220_000,
  headOfHousehold: 2_415_000,
  marriedFilingSeparately: 1_610_000,
};

const TAX_YEAR_2025 = 2025;
const TAX_YEAR_2026 = 2026;

/** Louisiana Act 11 figures from the truth pack. */
export const LA_ACT11_FIGURES = {
  rate2025Ppm: 30_000,
  rate2026Ppm: 30_000,
  singleStdDed2025Cents: 1_250_000,
  mfjStdDed2025Cents: 2_500_000,
  singleStdDed2026Cents: 1_287_500,
  mfjStdDed2026Cents: 2_575_000,
} as const;

function deductionSentence(year: number, d: StandardDeductionCents): string {
  return `TY${year} standard deduction: single ${formatUsdFromCents(d.single)}, married filing jointly ${formatUsdFromCents(d.marriedFilingJointly)}, head of household ${formatUsdFromCents(d.headOfHousehold)}, married filing separately ${formatUsdFromCents(d.marriedFilingSeparately)}.`;
}

/** Display sentence for TY2025 post-OBBBA standard deduction. */
export function ty2025StandardDeductionSentence(): string {
  return `${deductionSentence(TAX_YEAR_2025, TY2025_STANDARD_DEDUCTION_CENTS)} These TY2025 filing amounts reflect P.L. 119-21 (OBBBA) modifications after Rev. Proc. 2024-40. Pre-OBBBA Rev. Proc. 2024-40 amounts were single ${formatUsdFromCents(TY2025_PRE_OBBBA_STANDARD_DEDUCTION_CENTS.single)}, married filing jointly ${formatUsdFromCents(TY2025_PRE_OBBBA_STANDARD_DEDUCTION_CENTS.marriedFilingJointly)}, and head of household ${formatUsdFromCents(TY2025_PRE_OBBBA_STANDARD_DEDUCTION_CENTS.headOfHousehold)}.`;
}

/** Display sentence for TY2026 standard deduction. */
export function ty2026StandardDeductionSentence(): string {
  return deductionSentence(TAX_YEAR_2026, TY2026_STANDARD_DEDUCTION_CENTS);
}

/** Display sentence for Louisiana Act 11 rate and standard deduction. */
export function louisianaAct11Sentence(taxYear: number): string {
  const use2025 = taxYear === TAX_YEAR_2025;
  const rate = formatRatePpm(use2025 ? LA_ACT11_FIGURES.rate2025Ppm : LA_ACT11_FIGURES.rate2026Ppm);
  const single = use2025 ? LA_ACT11_FIGURES.singleStdDed2025Cents : LA_ACT11_FIGURES.singleStdDed2026Cents;
  const mfj = use2025 ? LA_ACT11_FIGURES.mfjStdDed2025Cents : LA_ACT11_FIGURES.mfjStdDed2026Cents;
  return `TY${taxYear} Louisiana Act 11 flat rate ${rate}; standard deduction single ${formatUsdFromCents(single)}, married filing jointly ${formatUsdFromCents(mfj)}.`;
}
