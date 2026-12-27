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

/** OBBBA senior deduction under IRC §151(d)(5)(C). CPA REVIEW ITEM. */
const SENIOR_DEDUCTION_CENTS = 600_000;
const SENIOR_DEDUCTION_PHASEOUT_SINGLE_CENTS = 7_500_000;
const SENIOR_DEDUCTION_PHASEOUT_MFJ_CENTS = 15_000_000;
const SENIOR_DEDUCTION_PHASEOUT_PPM = 60_000;

/** Section 179 dollar and investment-phaseout limits. */
const TY2025_SECTION_179_LIMIT_CENTS = 250_000_000;
const TY2025_SECTION_179_PHASEOUT_CENTS = 400_000_000;
const TY2026_SECTION_179_LIMIT_CENTS = 256_000_000;
const TY2026_SECTION_179_PHASEOUT_CENTS = 409_000_000;

/** Section 280F passenger-automobile depreciation caps from Rev. Proc. 2025-16 and Rev. Proc. 2026-15. */
const TY2025_280F_BONUS_CENTS = [2_020_000, 1_960_000, 1_180_000, 706_000] as const;
const TY2025_280F_NO_BONUS_FIRST_CENTS = 1_220_000;
const TY2026_280F_BONUS_CENTS = [2_030_000, 1_980_000, 1_190_000, 716_000] as const;
const TY2026_280F_NO_BONUS_FIRST_CENTS = 1_230_000;

/** Information-return thresholds. */
const TY2025_1099_NEC_MISC_CENTS = 60_000;
const TY2026_1099_NEC_MISC_CENTS = 200_000;
const FORM_1099_ATTORNEY_GROSS_CENTS = 60_000;
const FORM_1099_K_GROSS_CENTS = 2_000_000;
const FORM_1099_K_TXN_COUNT = 200;

/** OASDI Social Security wage base. */
const TY2025_OASDI_WAGE_BASE_CENTS = 17_610_000;
const TY2026_OASDI_WAGE_BASE_CENTS = 18_450_000;

/** Child tax credit after OBBBA. */
const CTC_AMOUNT_CENTS = 220_000;
const ACTC_REFUNDABLE_CENTS = 170_000;

/** Louisiana state sales-tax rates and vendor compensation. */
const LA_SALES_TAX_PRE_2025_PPM = 44_500;
const LA_SALES_TAX_2025_2029_PPM = 50_000;
const LA_SALES_TAX_FROM_2030_PPM = 47_500;
const LA_VENDOR_COMP_PPM = 8_400;
const LA_VENDOR_COMP_CAP_CENTS = 75_000;

/** Louisiana flat withholding rate for 2025 and later. */
const LA_WITHHOLDING_RATE_PPM = 30_900;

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

function capSentence(year: number, bonus: readonly number[], noBonusFirst: number): string {
  return `TY${year} §280F caps: with bonus ${formatUsdFromCents(bonus[0] ?? 0)} / ${formatUsdFromCents(bonus[1] ?? 0)} / ${formatUsdFromCents(bonus[2] ?? 0)} / ${formatUsdFromCents(bonus[3] ?? 0)}; without bonus first-year ${formatUsdFromCents(noBonusFirst)}.`;
}

/** Display sentence for TY2025 and TY2026 section 179 limits. */
export function section179LimitSentence(): string {
  return `TY2025 §179 dollar limit ${formatUsdFromCents(TY2025_SECTION_179_LIMIT_CENTS)} with phaseout beginning at ${formatUsdFromCents(TY2025_SECTION_179_PHASEOUT_CENTS)}. TY2026 §179 dollar limit ${formatUsdFromCents(TY2026_SECTION_179_LIMIT_CENTS)} with phaseout beginning at ${formatUsdFromCents(TY2026_SECTION_179_PHASEOUT_CENTS)}.`;
}

/** Display sentence for TY2025 and TY2026 section 280F automobile caps. */
export function section280FCapSentence(): string {
  return `${capSentence(TAX_YEAR_2025, TY2025_280F_BONUS_CENTS, TY2025_280F_NO_BONUS_FIRST_CENTS)} ${capSentence(TAX_YEAR_2026, TY2026_280F_BONUS_CENTS, TY2026_280F_NO_BONUS_FIRST_CENTS)}`;
}

/** Display sentence for 1099-NEC/MISC/K and attorney gross-proceeds thresholds. */
export function informationReturnThresholdSentence(): string {
  return `1099-NEC/MISC threshold ${formatUsdFromCents(TY2025_1099_NEC_MISC_CENTS)} for TY2025 and ${formatUsdFromCents(TY2026_1099_NEC_MISC_CENTS)} for TY2026. Form 1099-MISC box 10 attorney gross proceeds remain ${formatUsdFromCents(FORM_1099_ATTORNEY_GROSS_CENTS)}. Form 1099-K threshold ${formatUsdFromCents(FORM_1099_K_GROSS_CENTS)} and ${FORM_1099_K_TXN_COUNT} transactions.`;
}

/** Display sentence for OASDI wage bases. */
export function oasdiWageBaseSentence(): string {
  return `OASDI Social Security wage base ${formatUsdFromCents(TY2025_OASDI_WAGE_BASE_CENTS)} for TY2025 and ${formatUsdFromCents(TY2026_OASDI_WAGE_BASE_CENTS)} for TY2026.`;
}

/** Display sentence for the OBBBA senior deduction. */
export function seniorDeductionSentence(): string {
  return `IRC §151(d)(5)(C) senior deduction ${formatUsdFromCents(SENIOR_DEDUCTION_CENTS)} for TY2025-TY2028; phaseout begins at ${formatUsdFromCents(SENIOR_DEDUCTION_PHASEOUT_SINGLE_CENTS)} single / ${formatUsdFromCents(SENIOR_DEDUCTION_PHASEOUT_MFJ_CENTS)} MFJ at ${formatRatePpm(SENIOR_DEDUCTION_PHASEOUT_PPM)}; MFS amount $0.`;
}

/** Display sentence for the post-OBBBA child tax credit. */
export function childTaxCreditSentence(): string {
  return `IRC §24 child tax credit ${formatUsdFromCents(CTC_AMOUNT_CENTS)} for TY2025 and later after OBBBA; refundable additional child tax credit ${formatUsdFromCents(ACTC_REFUNDABLE_CENTS)}.`;
}

/** Display sentence for Louisiana sales-tax rates and vendor compensation. */
export function louisianaSalesTaxSentence(): string {
  return `Louisiana state sales tax ${formatRatePpm(LA_SALES_TAX_PRE_2025_PPM)} through 2024-12-31, ${formatRatePpm(LA_SALES_TAX_2025_2029_PPM)} for 2025-2029, and ${formatRatePpm(LA_SALES_TAX_FROM_2030_PPM)} starting 2030. Vendor compensation ${formatRatePpm(LA_VENDOR_COMP_PPM)} capped at ${formatUsdFromCents(LA_VENDOR_COMP_CAP_CENTS)} per month.`;
}

/** Display sentence for Louisiana income-tax withholding. */
export function louisianaWithholdingSentence(): string {
  return `Louisiana income tax withholding under LA R.S. 47:112 is a flat ${formatRatePpm(LA_WITHHOLDING_RATE_PPM)} for 2025 and later.`;
}

/** Display sentence for Louisiana Act 11 rate and standard deduction. */
export function louisianaAct11Sentence(taxYear: number): string {
  const use2025 = taxYear === TAX_YEAR_2025;
  const rate = formatRatePpm(use2025 ? LA_ACT11_FIGURES.rate2025Ppm : LA_ACT11_FIGURES.rate2026Ppm);
  const single = use2025 ? LA_ACT11_FIGURES.singleStdDed2025Cents : LA_ACT11_FIGURES.singleStdDed2026Cents;
  const mfj = use2025 ? LA_ACT11_FIGURES.mfjStdDed2025Cents : LA_ACT11_FIGURES.mfjStdDed2026Cents;
  return `TY${taxYear} Louisiana Act 11 flat rate ${rate}; standard deduction single ${formatUsdFromCents(single)}, married filing jointly ${formatUsdFromCents(mfj)}.`;
}
