import type { Paise, SalesLineItem } from '@/types';

export interface LinePriceInput {
  unitPrice: Paise;
  unitCost: Paise;
  qty: number;
  discountPercent?: number;
  discountAmount?: Paise;
  taxRatePercent: number;
}

export interface CalculatedLine {
  grossAmount: Paise;
  discountAmount: Paise;
  taxableAmount: Paise;
  taxAmount: Paise;
  lineTotal: Paise;
  costTotal: Paise;
  grossProfit: Paise;
}

export function calculateLineItem(input: LinePriceInput): CalculatedLine {
  const grossAmount = Math.round(input.unitPrice * input.qty);
  const rawDiscount =
    input.discountAmount !== undefined
      ? Math.round(input.discountAmount)
      : Math.round((grossAmount * (input.discountPercent || 0)) / 100);
  const discountAmount = Math.min(Math.max(0, rawDiscount), grossAmount);
  const taxableAmount = grossAmount - discountAmount;
  const taxAmount = Math.round((taxableAmount * input.taxRatePercent) / 100);
  const lineTotal = taxableAmount + taxAmount;
  const costTotal = Math.round(input.unitCost * input.qty);
  const grossProfit = taxableAmount - costTotal;

  return {
    grossAmount,
    discountAmount,
    taxableAmount,
    taxAmount,
    lineTotal,
    costTotal,
    grossProfit,
  };
}

export interface InvoiceTotalsInput {
  lines: SalesLineItem[];
  serviceCharge?: Paise;
  deliveryCharge?: Paise;
  exchangeCredit?: Paise;
  advanceApplied?: Paise;
  paidAmount?: Paise;
}

export interface InvoiceTotals {
  subtotal: Paise;
  discountTotal: Paise;
  taxTotal: Paise;
  serviceCharge: Paise;
  deliveryCharge: Paise;
  total: Paise;
  exchangeCreditApplied: Paise;
  advanceApplied: Paise;
  payableAmount: Paise;
  paidAmount: Paise;
  outstandingAmount: Paise;
  costOfGoods: Paise;
  grossProfit: Paise;
  grossMarginPercent: number;
}

export function calculateInvoiceTotals(input: InvoiceTotalsInput): InvoiceTotals {
  const subtotal = input.lines.reduce((sum, l) => sum + Math.round(l.unitPrice * l.qty), 0);
  const discountTotal = input.lines.reduce((sum, l) => sum + Math.round(l.discountAmount), 0);
  const taxTotal = input.lines.reduce((sum, l) => sum + Math.round(l.taxAmount), 0);
  const serviceCharge = Math.round(input.serviceCharge || 0);
  const deliveryCharge = Math.round(input.deliveryCharge || 0);
  const total = subtotal - discountTotal + taxTotal + serviceCharge + deliveryCharge;

  const exchangeCreditApplied = Math.min(Math.max(0, Math.round(input.exchangeCredit || 0)), total);
  const remainingAfterExchange = total - exchangeCreditApplied;
  const advanceApplied = Math.min(Math.max(0, Math.round(input.advanceApplied || 0)), remainingAfterExchange);
  const payableAmount = total - exchangeCreditApplied - advanceApplied;
  const paidAmount = Math.max(0, Math.round(input.paidAmount || 0));
  const outstandingAmount = Math.max(0, payableAmount - paidAmount);

  const costOfGoods = input.lines.reduce((sum, l) => sum + Math.round(l.unitCost * l.qty), 0);
  const netSalesExTax = subtotal - discountTotal;
  const grossProfit = netSalesExTax - costOfGoods;
  const grossMarginPercent = netSalesExTax > 0 ? Math.round((grossProfit / netSalesExTax) * 1000) / 10 : 0;

  return {
    subtotal,
    discountTotal,
    taxTotal,
    serviceCharge,
    deliveryCharge,
    total,
    exchangeCreditApplied,
    advanceApplied,
    payableAmount,
    paidAmount,
    outstandingAmount,
    costOfGoods,
    grossProfit,
    grossMarginPercent,
  };
}

export interface ExchangeValuationInput {
  baseValue: Paise;
  ageMonths: number;
  bodyCondition: 'excellent' | 'good' | 'fair' | 'poor';
  displayCondition: 'excellent' | 'good' | 'fair' | 'poor';
  cameraOk: boolean;
  speakerMicOk: boolean;
  chargingOk: boolean;
  hasOriginalInvoice: boolean;
  hasBoxCharger: boolean;
  marginPercent?: number;
}

export interface ExchangeValuationResult {
  baseValue: Paise;
  ageDeduction: Paise;
  conditionDeduction: Paise;
  repairDeduction: Paise;
  accessoryAdjustment: Paise;
  marginDeduction: Paise;
  estimatedValue: Paise;
  grade: 'A' | 'B' | 'C' | 'D';
}

export function calculateExchangeValuation(input: ExchangeValuationInput): ExchangeValuationResult {
  const ageRate = Math.min(0.45, Math.max(0, input.ageMonths * 0.015));
  const ageDeduction = Math.round(input.baseValue * ageRate);

  const condPenaltyMap = { excellent: 0, good: 0.08, fair: 0.18, poor: 0.32 };
  const bodyPen = condPenaltyMap[input.bodyCondition];
  const dispPen = condPenaltyMap[input.displayCondition];
  const conditionDeduction = Math.round(input.baseValue * ((bodyPen + dispPen) / 2));

  let repairDeduction = 0;
  if (!input.cameraOk) repairDeduction += Math.round(input.baseValue * 0.1);
  if (!input.speakerMicOk) repairDeduction += Math.round(input.baseValue * 0.06);
  if (!input.chargingOk) repairDeduction += Math.round(input.baseValue * 0.07);

  let accessoryAdjustment = 0;
  if (input.hasOriginalInvoice) accessoryAdjustment += Math.round(input.baseValue * 0.04);
  if (input.hasBoxCharger) accessoryAdjustment += Math.round(input.baseValue * 0.03);

  const subtotal = Math.max(0, input.baseValue - ageDeduction - conditionDeduction - repairDeduction + accessoryAdjustment);
  const marginPct = input.marginPercent ?? 12;
  const marginDeduction = Math.round((subtotal * marginPct) / 100);
  const estimatedValue = Math.max(50000, subtotal - marginDeduction); // floor ₹500

  let grade: 'A' | 'B' | 'C' | 'D' = 'A';
  if (!input.cameraOk || !input.speakerMicOk || !input.chargingOk || input.displayCondition === 'poor' || input.bodyCondition === 'poor') {
    grade = 'D';
  } else if (input.bodyCondition === 'fair' || input.displayCondition === 'fair') {
    grade = 'C';
  } else if (input.bodyCondition === 'good' || input.displayCondition === 'good') {
    grade = 'B';
  }

  return {
    baseValue: input.baseValue,
    ageDeduction,
    conditionDeduction,
    repairDeduction,
    accessoryAdjustment,
    marginDeduction,
    estimatedValue,
    grade,
  };
}

export function calculateRefurbishmentCost(
  acquisitionCost: Paise,
  sparePartCost: Paise,
  laborCost: Paise,
  otherCost: Paise,
): Paise {
  return Math.max(0, Math.round(acquisitionCost + sparePartCost + laborCost + otherCost));
}

export function calculateRepairEstimate(
  partsTotal: Paise,
  laborCharge: Paise,
  otherCharge: Paise,
  discount: Paise,
  taxRatePercent: number,
  warrantyCoverageAmount: Paise,
): { taxable: Paise; taxAmount: Paise; totalEstimate: Paise } {
  const gross = partsTotal + laborCharge + otherCharge;
  const taxable = Math.max(0, gross - discount - warrantyCoverageAmount);
  const taxAmount = Math.round((taxable * taxRatePercent) / 100);
  return {
    taxable,
    taxAmount,
    totalEstimate: taxable + taxAmount,
  };
}
