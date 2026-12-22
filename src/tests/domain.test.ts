import { describe, expect, it } from 'vitest';
import {
  calculateExchangeValuation,
  calculateInvoiceTotals,
  calculateLineItem,
  calculateRefurbishmentCost,
  calculateRepairEstimate,
} from '@/domain/pricing';
import {
  calculateDemandForecasts,
  calculateReorderRecommendations,
  runLocalAssistantQuery,
} from '@/domain/intelligence';
import { csvEscape, toPaise } from '@/utils/format';
import type { Product, SalesInvoice } from '@/types';

const sampleProduct: Product = {
  id: 'p-test',
  sku: 'LEO-TST-01',
  barcode: '8901000000001',
  name: 'Test Smart Phone',
  brandId: 'b-1',
  model: 'TS-1',
  categoryId: 'c-1',
  description: 'Test',
  releaseYear: 2026,
  trackingType: 'quantity',
  taxRatePercent: 18,
  warrantyMonths: 12,
  supplierId: 's-1',
  discountEligible: true,
  serviceEligible: true,
  specs: { ram: '8 GB', storage: '128 GB' },
  purchaseCost: toPaise(10000),
  sellingPrice: toPaise(12000),
  mrp: toPaise(14000),
  thumbnail: '',
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('Pricing Engine (Integer Paise)', () => {
  it('calculates line item tax, discount, and gross profit accurately', () => {
    const res = calculateLineItem({
      unitPrice: toPaise(10000),
      unitCost: toPaise(8000),
      qty: 2,
      discountPercent: 10,
      taxRatePercent: 18,
    });
    expect(res.grossAmount).toBe(toPaise(20000));
    expect(res.discountAmount).toBe(toPaise(2000));
    expect(res.taxableAmount).toBe(toPaise(18000));
    expect(res.taxAmount).toBe(toPaise(3240));
    expect(res.lineTotal).toBe(toPaise(21240));
    expect(res.grossProfit).toBe(toPaise(2000));
  });

  it('keeps exchange credit and advance separate from invoice total and discount', () => {
    const line = {
      id: 'l1',
      productId: 'p-test',
      productName: 'Phone',
      variantName: 'Std',
      sku: 'SKU',
      brandName: 'Brand',
      trackingType: 'imei' as const,
      qty: 1,
      unitCost: toPaise(14000),
      unitPrice: toPaise(18000),
      discountAmount: 0,
      taxRatePercent: 18,
      taxAmount: toPaise(3240),
      lineTotal: toPaise(21240),
      warrantyMonths: 12,
    };
    const totals = calculateInvoiceTotals({
      lines: [line],
      exchangeCredit: toPaise(5000),
      advanceApplied: toPaise(2000),
      paidAmount: toPaise(10000),
    });
    expect(totals.total).toBe(toPaise(21240));
    expect(totals.payableAmount).toBe(toPaise(14240));
    expect(totals.outstandingAmount).toBe(toPaise(4240));
    expect(totals.grossProfit).toBe(toPaise(4000));
  });

  it('calculates illustrative device exchange valuation and grades', () => {
    const val = calculateExchangeValuation({
      baseValue: toPaise(20000),
      ageMonths: 10,
      bodyCondition: 'excellent',
      displayCondition: 'excellent',
      cameraOk: true,
      speakerMicOk: true,
      chargingOk: true,
      hasOriginalInvoice: true,
      hasBoxCharger: true,
      marginPercent: 10,
    });
    expect(val.grade).toBe('A');
    expect(val.estimatedValue).toBeGreaterThan(toPaise(14000));
    expect(val.estimatedValue).toBeLessThan(toPaise(20000));
  });

  it('calculates refurbishment cost and repair estimate properly', () => {
    expect(calculateRefurbishmentCost(toPaise(10000), toPaise(1500), toPaise(500), toPaise(200))).toBe(toPaise(12200));
    const est = calculateRepairEstimate(toPaise(2000), toPaise(500), 0, 0, 18, toPaise(500));
    expect(est.taxable).toBe(toPaise(2000));
    expect(est.taxAmount).toBe(toPaise(360));
    expect(est.totalEstimate).toBe(toPaise(2360));
  });
});

describe('Local Intelligence Engine', () => {
  it('handles insufficient historical sales data truthfully in forecasting', () => {
    const forecasts = calculateDemandForecasts({
      products: [sampleProduct],
      brands: [{ id: 'b-1', name: 'DemoBrand', code: 'DB', categories: [], manufacturerInfo: '', warrantyPolicy: '', supplierIds: [], isActive: true }],
      categories: [{ id: 'c-1', name: 'Phones', code: 'PH', parentGroup: 'Mobile Phones', defaultTracking: 'imei', defaultWarrantyMonths: 12, defaultTaxRate: 18, defaultReorderLevel: 4, unit: 'PCS', specTemplate: 'smartphone', isActive: true }],
      invoices: [],
    });
    expect(forecasts[0].method).toBe('Insufficient Data');
    expect(forecasts[0].forecast30d).toBeNull();
  });

  it('flags low stock products for reorder without double-counting incoming stock', () => {
    const inv: SalesInvoice = {
      id: 'inv-1',
      invoiceNo: 'INV-1',
      date: new Date().toISOString(),
      dueDate: new Date().toISOString(),
      customerId: 'c1',
      branchId: 'br-1',
      salespersonId: 's1',
      lines: [
        {
          id: 'l1', productId: 'p-test', productName: 'Test Smart Phone', variantName: 'Std', sku: 'LEO-TST-01', brandName: 'DemoBrand',
          trackingType: 'quantity', qty: 12, unitCost: toPaise(10000), unitPrice: toPaise(12000), discountAmount: 0, taxRatePercent: 18, taxAmount: 0, lineTotal: toPaise(144000), warrantyMonths: 12,
        },
      ],
      subtotal: toPaise(144000), discountTotal: 0, taxTotal: 0, serviceCharge: 0, deliveryCharge: 0, total: toPaise(144000),
      exchangeCreditApplied: 0, advanceApplied: 0, payableAmount: toPaise(144000), paidAmount: toPaise(144000), outstandingAmount: 0,
      paymentStatus: 'paid', costOfGoods: toPaise(120000), grossProfit: toPaise(24000), isDemo: true,
    };
    const recs = calculateReorderRecommendations({
      products: [sampleProduct],
      variants: [],
      brands: [],
      devices: [],
      lots: [{ id: 'lot-1', productId: 'p-test', variantId: 'v1', branchId: 'br-1', warehouseId: 'w1', batchCode: 'B1', physicalQty: 1, reservedQty: 0, avgCost: toPaise(10000), reorderLevel: 5, receivedDate: new Date().toISOString(), condition: 'new' }],
      invoices: [inv],
      purchaseOrders: [],
    });
    expect(recs.length).toBe(1);
    expect(recs[0].priority).toBe('critical');
    expect(recs[0].suggestedQty).toBeGreaterThan(0);
  });

  it('answers unsupported assistant queries honestly without fabricating data', () => {
    const reply = runLocalAssistantQuery('What is the live stock price of Apple today?', {
      invoices: [],
      products: [],
      brands: [],
      categories: [],
      devices: [],
      lots: [],
      purchaseOrders: [],
      purchaseInvoices: [],
      serviceRequests: [],
      warrantyClaims: [],
      branches: [],
      staff: [],
      branchId: 'all',
    });
    expect(reply.content).toContain('Local Intelligence — Demo');
    expect(reply.content).toContain('no external AI API');
  });
});

describe('Security & CSV Export Helpers', () => {
  it('escapes formula-like text in CSV exports', () => {
    expect(csvEscape('=SUM(A1:A5)')).toBe("'=SUM(A1:A5)");
    expect(csvEscape('Hello, World')).toBe('"Hello, World"');
  });
});
