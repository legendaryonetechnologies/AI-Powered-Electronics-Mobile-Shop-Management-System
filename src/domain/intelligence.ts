import { differenceInDays, parseISO, subDays, isAfter, startOfDay } from 'date-fns';
import type {
  AssistantMessage,
  Branch,
  Brand,
  Category,
  DeviceRecord,
  InventoryLot,
  Paise,
  Product,
  ProductCompatibility,
  ProductVariant,
  PurchaseInvoice,
  PurchaseOrder,
  SalesInvoice,
  ServiceRequest,
  Staff,
  WarrantyClaim,
} from '@/types';
import { formatINR, uid } from '@/utils/format';

export interface ReorderRecommendation {
  productId: string;
  productName: string;
  variantId?: string;
  sku: string;
  brandName: string;
  avgDailySales: number;
  recentDailySales: number;
  availableStock: number;
  reservedQty: number;
  incomingQty: number;
  leadTimeDays: number;
  safetyStock: number;
  reorderPoint: number;
  coverageDays: number;
  suggestedQty: number;
  priority: 'critical' | 'high' | 'medium' | 'low';
  reason: string;
  supplierId: string;
}

export interface ForecastResult {
  productId: string;
  productName: string;
  sku: string;
  brandName: string;
  categoryName: string;
  observationDays: number;
  historicalUnits: number;
  avgDailyDemand: number;
  method: 'Weighted Moving Average + Trend' | 'Simple Moving Average' | 'Insufficient Data';
  trendDirection: 'rising' | 'stable' | 'declining' | 'unknown';
  forecast7d: number | null;
  forecast14d: number | null;
  forecast30d: number | null;
  range30d: [number, number] | null;
  warning?: string;
}

export interface AgeingBucketItem {
  id: string;
  ref: string;
  productName: string;
  brandName: string;
  branchId: string;
  receivedDate: string;
  daysInStock: number;
  band: '0-30' | '31-60' | '61-90' | '91-180' | '180+';
  value: Paise;
  suggestedAction: string;
}

export interface ProductProfitabilityRow {
  productId: string;
  productName: string;
  brandName: string;
  categoryName: string;
  unitsSold: number;
  netSales: Paise;
  discountImpact: Paise;
  cogs: Paise;
  grossProfit: Paise;
  marginPercent: number;
  classification: 'high_margin' | 'high_volume' | 'low_margin' | 'balanced';
}

export interface GeneratedInsight {
  id: string;
  category: 'business_health' | 'stock' | 'sales' | 'procurement' | 'profitability' | 'service' | 'attachment';
  priority: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  metric: string;
  observed: string;
  comparison: string;
  reason: string;
  suggestedAction: string;
  dataQuality: 'sufficient' | 'limited';
  link: string;
}

export interface RecommendationCriteria {
  budgetMax: Paise;
  categoryId?: string;
  preferredBrandId?: string;
  minRamGb?: number;
  minStorageGb?: number;
  usage: 'everyday' | 'office' | 'photography' | 'entertainment' | 'gaming' | 'student' | 'business';
  inStockOnly?: boolean;
}

export interface RecommendedProductResult {
  product: Product;
  brandName: string;
  score: number;
  availableStock: number;
  reasons: string[];
  tradeOffs: string[];
}

export interface CompatibilityRecommendation {
  accessory: Product;
  availableStock: number;
  score: number;
  reason: string;
  coPurchaseCount: number;
}

function getStockForProduct(
  product: Product,
  devices: DeviceRecord[],
  lots: InventoryLot[],
  branchId: string,
): { available: number; reserved: number } {
  const matchBranch = (bid: string) => branchId === 'all' || bid === branchId;
  if (product.trackingType === 'imei' || product.trackingType === 'serial') {
    const pDevices = devices.filter((d) => d.productId === product.id && matchBranch(d.branchId));
    return {
      available: pDevices.filter((d) => d.status === 'available').length,
      reserved: pDevices.filter((d) => d.status === 'reserved').length,
    };
  }
  const pLots = lots.filter((l) => l.productId === product.id && l.condition === 'new' && matchBranch(l.branchId));
  return {
    available: pLots.reduce((s, l) => s + Math.max(0, l.physicalQty - l.reservedQty), 0),
    reserved: pLots.reduce((s, l) => s + l.reservedQty, 0),
  };
}

export function calculateReorderRecommendations(params: {
  products: Product[];
  variants: ProductVariant[];
  brands: Brand[];
  devices: DeviceRecord[];
  lots: InventoryLot[];
  invoices: SalesInvoice[];
  purchaseOrders: PurchaseOrder[];
  branchId?: string;
  historyDays?: number;
  safetyDays?: number;
}): ReorderRecommendation[] {
  const branchId = params.branchId || 'all';
  const historyDays = params.historyDays || 60;
  const safetyDays = params.safetyDays || 7;
  const cutoff = subDays(new Date(), historyDays);
  const recentCutoff = subDays(new Date(), 14);

  const brandMap = new Map(params.brands.map((b) => [b.id, b.name]));
  const relevantInvoices = params.invoices.filter(
    (inv) =>
      inv.paymentStatus !== 'void' &&
      (branchId === 'all' || inv.branchId === branchId) &&
      isAfter(parseISO(inv.date), cutoff),
  );

  const results: ReorderRecommendation[] = [];

  for (const product of params.products) {
    if (!product.isActive || product.isDiscontinued) continue;
    const { available, reserved } = getStockForProduct(product, params.devices, params.lots, branchId);

    const salesUnits = relevantInvoices.reduce(
      (sum, inv) =>
        sum +
        inv.lines
          .filter((l) => l.productId === product.id)
          .reduce((ls, l) => ls + l.qty, 0),
      0,
    );
    const recentUnits = relevantInvoices
      .filter((inv) => isAfter(parseISO(inv.date), recentCutoff))
      .reduce(
        (sum, inv) =>
          sum +
          inv.lines
            .filter((l) => l.productId === product.id)
            .reduce((ls, l) => ls + l.qty, 0),
        0,
      );

    const incomingQty = params.purchaseOrders
      .filter(
        (po) =>
          ['approved', 'issued', 'partially_received'].includes(po.status) &&
          (branchId === 'all' || po.branchId === branchId),
      )
      .reduce(
        (sum, po) =>
          sum +
          po.lines
            .filter((l) => l.productId === product.id)
            .reduce((ls, l) => ls + Math.max(0, l.orderedQty - l.receivedQty), 0),
        0,
      );

    const variant = params.variants.find((v) => v.productId === product.id);
    const leadTimeDays = variant?.leadTimeDays || 5;
    const avgDailySales = Math.round((salesUnits / historyDays) * 100) / 100;
    const recentDailySales = Math.round((recentUnits / 14) * 100) / 100;
    const effectiveDaily = Math.max(avgDailySales, recentDailySales * 0.7);
    const safetyStock = Math.max(variant?.safetyStock || 2, Math.ceil(effectiveDaily * safetyDays));
    const reorderPoint = Math.max(variant?.reorderLevel || 3, Math.ceil(effectiveDaily * leadTimeDays + safetyStock));
    const projectedAvailable = available + incomingQty;
    const targetStock = Math.ceil(reorderPoint + effectiveDaily * 14);
    const suggestedQty = Math.max(0, targetStock - projectedAvailable);
    const coverageDays = effectiveDaily > 0 ? Math.round((available / effectiveDaily) * 10) / 10 : available > 0 ? 999 : 0;

    if (projectedAvailable <= reorderPoint || available <= 2) {
      let priority: ReorderRecommendation['priority'] = 'low';
      if (available === 0 || coverageDays < 3) priority = 'critical';
      else if (coverageDays < leadTimeDays || available <= safetyStock) priority = 'high';
      else if (projectedAvailable <= reorderPoint) priority = 'medium';

      results.push({
        productId: product.id,
        productName: product.name,
        variantId: variant?.id,
        sku: product.sku,
        brandName: brandMap.get(product.brandId) || 'Generic',
        avgDailySales,
        recentDailySales,
        availableStock: available,
        reservedQty: reserved,
        incomingQty,
        leadTimeDays,
        safetyStock,
        reorderPoint,
        coverageDays,
        suggestedQty: Math.max(suggestedQty, available === 0 ? 5 : 2),
        priority,
        reason: `Available (${available}) + Incoming (${incomingQty}) is below reorder point (${reorderPoint}) based on ${avgDailySales}/day avg demand, ${leadTimeDays}d lead time, and ${safetyStock} safety stock.`,
        supplierId: product.supplierId,
      });
    }
  }

  const order = { critical: 0, high: 1, medium: 2, low: 3 };
  return results.sort((a, b) => order[a.priority] - order[b.priority] || a.coverageDays - b.coverageDays);
}

export function calculateDemandForecasts(params: {
  products: Product[];
  brands: Brand[];
  categories: Category[];
  invoices: SalesInvoice[];
  branchId?: string;
  historyDays?: number;
}): ForecastResult[] {
  const branchId = params.branchId || 'all';
  const historyDays = params.historyDays || 90;
  const now = startOfDay(new Date());
  const cutoff = subDays(now, historyDays);
  const brandMap = new Map(params.brands.map((b) => [b.id, b.name]));
  const catMap = new Map(params.categories.map((c) => [c.id, c.name]));

  const relevantInvoices = params.invoices.filter(
    (inv) =>
      inv.paymentStatus !== 'void' &&
      (branchId === 'all' || inv.branchId === branchId) &&
      isAfter(parseISO(inv.date), cutoff),
  );

  return params.products
    .filter((p) => p.isActive)
    .map((product) => {
      const salesByPeriod = [0, 0, 0]; // oldest 30d, mid 30d, recent 30d
      let totalUnits = 0;

      for (const inv of relevantInvoices) {
        const qty = inv.lines.filter((l) => l.productId === product.id).reduce((s, l) => s + l.qty, 0);
        if (qty <= 0) continue;
        totalUnits += qty;
        const daysAgo = differenceInDays(now, parseISO(inv.date));
        if (daysAgo < 30) salesByPeriod[2] += qty;
        else if (daysAgo < 60) salesByPeriod[1] += qty;
        else salesByPeriod[0] += qty;
      }

      if (totalUnits < 2) {
        return {
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          brandName: brandMap.get(product.brandId) || '—',
          categoryName: catMap.get(product.categoryId) || '—',
          observationDays: historyDays,
          historicalUnits: totalUnits,
          avgDailyDemand: Math.round((totalUnits / historyDays) * 100) / 100,
          method: 'Insufficient Data' as const,
          trendDirection: 'unknown' as const,
          forecast7d: null,
          forecast14d: null,
          forecast30d: null,
          range30d: null,
          warning: 'Insufficient historical sales (minimum 2 units in window required for planning estimate).',
        };
      }

      // Weighted Moving Average (0.2, 0.3, 0.5)
      const wma30 = salesByPeriod[0] * 0.2 + salesByPeriod[1] * 0.3 + salesByPeriod[2] * 0.5;
      const trendRatio = salesByPeriod[1] > 0 ? salesByPeriod[2] / salesByPeriod[1] : 1;
      const clampedTrend = Math.min(1.25, Math.max(0.8, trendRatio));
      const adjusted30 = Math.max(1, Math.round(wma30 * clampedTrend));
      const avgDaily = Math.round((adjusted30 / 30) * 100) / 100;

      const trendDirection: ForecastResult['trendDirection'] =
        clampedTrend > 1.08 ? 'rising' : clampedTrend < 0.92 ? 'declining' : 'stable';

      return {
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        brandName: brandMap.get(product.brandId) || '—',
        categoryName: catMap.get(product.categoryId) || '—',
        observationDays: historyDays,
        historicalUnits: totalUnits,
        avgDailyDemand: avgDaily,
        method: 'Weighted Moving Average + Trend' as const,
        trendDirection,
        forecast7d: Math.max(1, Math.round(avgDaily * 7)),
        forecast14d: Math.max(1, Math.round(avgDaily * 14)),
        forecast30d: adjusted30,
        range30d: [Math.max(0, Math.round(adjusted30 * 0.8)), Math.round(adjusted30 * 1.25)] as [number, number],
      };
    })
    .sort((a, b) => b.historicalUnits - a.historicalUnits);
}

export function calculateInventoryAgeing(params: {
  devices: DeviceRecord[];
  products: Product[];
  brands: Brand[];
  branchId?: string;
}): { items: AgeingBucketItem[]; summary: Record<'0-30' | '31-60' | '61-90' | '91-180' | '180+', { count: number; value: Paise }> } {
  const branchId = params.branchId || 'all';
  const prodMap = new Map(params.products.map((p) => [p.id, p]));
  const brandMap = new Map(params.brands.map((b) => [b.id, b.name]));
  const now = new Date();

  const summary: Record<'0-30' | '31-60' | '61-90' | '91-180' | '180+', { count: number; value: Paise }> = {
    '0-30': { count: 0, value: 0 },
    '31-60': { count: 0, value: 0 },
    '61-90': { count: 0, value: 0 },
    '91-180': { count: 0, value: 0 },
    '180+': { count: 0, value: 0 },
  };

  const items: AgeingBucketItem[] = [];

  for (const d of params.devices) {
    if (!['available', 'refurbished', 'damaged', 'quarantined'].includes(d.status)) continue;
    if (branchId !== 'all' && d.branchId !== branchId) continue;

    const prod = prodMap.get(d.productId);
    const days = Math.max(0, differenceInDays(now, parseISO(d.receivedDate)));
    let band: AgeingBucketItem['band'] = '0-30';
    let suggestedAction = 'Normal retail rotation.';
    if (days > 180) {
      band = '180+';
      suggestedAction = 'Review clearance pricing, bundle offer, or supplier return discussion.';
    } else if (days > 90) {
      band = '91-180';
      suggestedAction = 'Review showroom placement, branch transfer demand, or bundle promotion.';
    } else if (days > 60) {
      band = '61-90';
      suggestedAction = 'Monitor weekly sell-through and pause new replenishment.';
    } else if (days > 30) {
      band = '31-60';
      suggestedAction = 'Healthy stock age; feature in customer comparisons.';
    }

    summary[band].count += 1;
    summary[band].value += d.acquisitionCost;

    items.push({
      id: d.id,
      ref: d.imei1 || d.serialNumber || d.deviceCode,
      productName: prod?.name || 'Unknown Device',
      brandName: prod ? brandMap.get(prod.brandId) || '—' : '—',
      branchId: d.branchId,
      receivedDate: d.receivedDate,
      daysInStock: days,
      band,
      value: d.acquisitionCost,
      suggestedAction,
    });
  }

  return {
    items: items.sort((a, b) => b.daysInStock - a.daysInStock),
    summary,
  };
}

export function calculateProductProfitability(params: {
  products: Product[];
  brands: Brand[];
  categories: Category[];
  invoices: SalesInvoice[];
  branchId?: string;
}): ProductProfitabilityRow[] {
  const branchId = params.branchId || 'all';
  const prodMap = new Map(params.products.map((p) => [p.id, p]));
  const brandMap = new Map(params.brands.map((b) => [b.id, b.name]));
  const catMap = new Map(params.categories.map((c) => [c.id, c.name]));

  const agg = new Map<string, { units: number; netSales: Paise; discount: Paise; cogs: Paise }>();

  for (const inv of params.invoices) {
    if (inv.paymentStatus === 'void') continue;
    if (branchId !== 'all' && inv.branchId !== branchId) continue;
    for (const line of inv.lines) {
      const cur = agg.get(line.productId) || { units: 0, netSales: 0, discount: 0, cogs: 0 };
      const gross = line.unitPrice * line.qty;
      cur.units += line.qty;
      cur.netSales += gross - line.discountAmount;
      cur.discount += line.discountAmount;
      cur.cogs += line.unitCost * line.qty;
      agg.set(line.productId, cur);
    }
  }

  const rows: ProductProfitabilityRow[] = [];
  for (const [productId, data] of agg.entries()) {
    const prod = prodMap.get(productId);
    if (!prod) continue;
    const grossProfit = data.netSales - data.cogs;
    const marginPercent = data.netSales > 0 ? Math.round((grossProfit / data.netSales) * 1000) / 10 : 0;
    let classification: ProductProfitabilityRow['classification'] = 'balanced';
    if (marginPercent >= 25) classification = 'high_margin';
    else if (data.units >= 10) classification = 'high_volume';
    else if (marginPercent < 10) classification = 'low_margin';

    rows.push({
      productId,
      productName: prod.name,
      brandName: brandMap.get(prod.brandId) || '—',
      categoryName: catMap.get(prod.categoryId) || '—',
      unitsSold: data.units,
      netSales: data.netSales,
      discountImpact: data.discount,
      cogs: data.cogs,
      grossProfit,
      marginPercent,
      classification,
    });
  }

  return rows.sort((a, b) => b.grossProfit - a.grossProfit);
}

export function calculateAccessoryAttachment(params: {
  invoices: SalesInvoice[];
  products: Product[];
  categories: Category[];
  branches: Branch[];
  staff: Staff[];
  branchId?: string;
}): {
  eligibleInvoices: number;
  attachedInvoices: number;
  attachmentRate: number;
  avgAccessoryRevenue: Paise;
  byBranch: Array<{ branchName: string; eligible: number; attached: number; rate: number }>;
  byStaff: Array<{ staffName: string; eligible: number; attached: number; rate: number }>;
  topPairs: Array<{ pair: string; count: number }>;
} {
  const branchId = params.branchId || 'all';
  const prodCatMap = new Map(params.products.map((p) => [p.id, p.categoryId]));
  const catGroupMap = new Map(params.categories.map((c) => [c.id, c.parentGroup]));
  const branchMap = new Map(params.branches.map((b) => [b.id, b.shortName]));
  const staffMap = new Map(params.staff.map((s) => [s.id, s.name]));

  const isDevice = (productId: string) => {
    const cid = prodCatMap.get(productId);
    const group = cid ? catGroupMap.get(cid) : '';
    return group === 'Mobile Phones' || group === 'Computers & Laptops';
  };
  const isAccessory = (productId: string) => {
    const cid = prodCatMap.get(productId);
    const group = cid ? catGroupMap.get(cid) : '';
    return group === 'Mobile Accessories' || group === 'Smart Devices';
  };

  let eligibleInvoices = 0;
  let attachedInvoices = 0;
  let totalAccessoryRev = 0;

  const branchAgg = new Map<string, { eligible: number; attached: number }>();
  const staffAgg = new Map<string, { eligible: number; attached: number }>();
  const pairAgg = new Map<string, number>();

  for (const inv of params.invoices) {
    if (inv.paymentStatus === 'void') continue;
    if (branchId !== 'all' && inv.branchId !== branchId) continue;

    const deviceLines = inv.lines.filter((l) => isDevice(l.productId));
    if (deviceLines.length === 0) continue;

    eligibleInvoices += 1;
    const accLines = inv.lines.filter((l) => isAccessory(l.productId));
    const bCur = branchAgg.get(inv.branchId) || { eligible: 0, attached: 0 };
    bCur.eligible += 1;
    const sCur = staffAgg.get(inv.salespersonId) || { eligible: 0, attached: 0 };
    sCur.eligible += 1;

    if (accLines.length > 0) {
      attachedInvoices += 1;
      bCur.attached += 1;
      sCur.attached += 1;
      totalAccessoryRev += accLines.reduce((s, l) => s + l.lineTotal, 0);
      const devName = deviceLines[0].productName;
      for (const acc of accLines) {
        const key = `${devName} + ${acc.productName}`;
        pairAgg.set(key, (pairAgg.get(key) || 0) + 1);
      }
    }

    branchAgg.set(inv.branchId, bCur);
    staffAgg.set(inv.salespersonId, sCur);
  }

  return {
    eligibleInvoices,
    attachedInvoices,
    attachmentRate: eligibleInvoices > 0 ? Math.round((attachedInvoices / eligibleInvoices) * 1000) / 10 : 0,
    avgAccessoryRevenue: attachedInvoices > 0 ? Math.round(totalAccessoryRev / attachedInvoices) : 0,
    byBranch: Array.from(branchAgg.entries()).map(([id, v]) => ({
      branchName: branchMap.get(id) || id,
      eligible: v.eligible,
      attached: v.attached,
      rate: v.eligible > 0 ? Math.round((v.attached / v.eligible) * 1000) / 10 : 0,
    })),
    byStaff: Array.from(staffAgg.entries())
      .map(([id, v]) => ({
        staffName: staffMap.get(id) || id,
        eligible: v.eligible,
        attached: v.attached,
        rate: v.eligible > 0 ? Math.round((v.attached / v.eligible) * 1000) / 10 : 0,
      }))
      .sort((a, b) => b.eligible - a.eligible)
      .slice(0, 8),
    topPairs: Array.from(pairAgg.entries())
      .map(([pair, count]) => ({ pair, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
  };
}

export function recommendAccessoriesForProduct(params: {
  selectedProduct: Product;
  products: Product[];
  compatibilities: ProductCompatibility[];
  devices: DeviceRecord[];
  lots: InventoryLot[];
  invoices: SalesInvoice[];
  branchId?: string;
}): CompatibilityRecommendation[] {
  const branchId = params.branchId || 'all';
  const rules = params.compatibilities.filter(
    (c) => c.sourceProductId === params.selectedProduct.id || c.sourceCategoryId === params.selectedProduct.categoryId,
  );
  const prodMap = new Map(params.products.map((p) => [p.id, p]));

  const coPurchase = new Map<string, number>();
  for (const inv of params.invoices) {
    if (inv.lines.some((l) => l.productId === params.selectedProduct.id)) {
      for (const line of inv.lines) {
        if (line.productId !== params.selectedProduct.id) {
          coPurchase.set(line.productId, (coPurchase.get(line.productId) || 0) + 1);
        }
      }
    }
  }

  const seen = new Set<string>();
  const recs: CompatibilityRecommendation[] = [];

  for (const rule of rules) {
    if (seen.has(rule.accessoryProductId)) continue;
    const acc = prodMap.get(rule.accessoryProductId);
    if (!acc || !acc.isActive) continue;
    seen.add(rule.accessoryProductId);

    const { available } = getStockForProduct(acc, params.devices, params.lots, branchId);
    const coCount = coPurchase.get(acc.id) || 0;
    const score = rule.priority * 10 + (available > 0 ? 25 : 0) + Math.min(20, coCount * 2);

    recs.push({
      accessory: acc,
      availableStock: available,
      score,
      reason: rule.reason,
      coPurchaseCount: coCount,
    });
  }

  return recs.sort((a, b) => b.score - a.score).slice(0, 6);
}

export function recommendProductsByPreferences(params: {
  products: Product[];
  brands: Brand[];
  devices: DeviceRecord[];
  lots: InventoryLot[];
  criteria: RecommendationCriteria;
  branchId?: string;
}): RecommendedProductResult[] {
  const branchId = params.branchId || 'all';
  const brandMap = new Map(params.brands.map((b) => [b.id, b.name]));
  const parseNum = (s?: string) => {
    if (!s) return 0;
    const m = s.match(/(\d+)/);
    return m ? parseInt(m[1], 10) : 0;
  };

  const results: RecommendedProductResult[] = [];

  for (const p of params.products) {
    if (!p.isActive) continue;
    if (params.criteria.categoryId && p.categoryId !== params.criteria.categoryId) continue;

    const { available } = getStockForProduct(p, params.devices, params.lots, branchId);
    if (params.criteria.inStockOnly && available === 0) continue;

    let score = 40;
    const reasons: string[] = [];
    const tradeOffs: string[] = [];

    if (p.sellingPrice <= params.criteria.budgetMax) {
      score += 25;
      reasons.push(`Fits within budget (${formatINR(params.criteria.budgetMax)}).`);
    } else if (p.sellingPrice <= params.criteria.budgetMax * 1.1) {
      score += 8;
      tradeOffs.push(`Slightly above budget by ${formatINR(p.sellingPrice - params.criteria.budgetMax)}.`);
    } else {
      continue;
    }

    if (params.criteria.preferredBrandId && p.brandId === params.criteria.preferredBrandId) {
      score += 15;
      reasons.push(`Matches preferred brand (${brandMap.get(p.brandId)}).`);
    }

    const ramGb = parseNum(p.specs.ram);
    if (params.criteria.minRamGb) {
      if (ramGb >= params.criteria.minRamGb) {
        score += 10;
        reasons.push(`Meets RAM requirement (${p.specs.ram}).`);
      } else {
        score -= 10;
        tradeOffs.push(`RAM (${p.specs.ram || 'N/A'}) below requested ${params.criteria.minRamGb} GB.`);
      }
    }

    const storageGb = parseNum(p.specs.storage);
    if (params.criteria.minStorageGb) {
      if (storageGb >= params.criteria.minStorageGb) {
        score += 10;
        reasons.push(`Meets storage requirement (${p.specs.storage}).`);
      } else {
        score -= 10;
        tradeOffs.push(`Storage (${p.specs.storage || 'N/A'}) below requested ${params.criteria.minStorageGb} GB.`);
      }
    }

    if (available > 0) {
      score += 10;
      reasons.push(`${available} unit(s) currently available.`);
    } else {
      score -= 15;
      tradeOffs.push('Currently out of stock in selected branch.');
    }

    if (params.criteria.usage === 'gaming' && ramGb >= 8) {
      score += 8;
      reasons.push('Higher RAM specification suited for multitasking/gaming.');
    } else if (params.criteria.usage === 'photography' && p.specs.camera) {
      score += 6;
      reasons.push(`Listed camera spec: ${p.specs.camera}.`);
    } else if (params.criteria.usage === 'student' && p.sellingPrice <= 2500000) {
      score += 6;
      reasons.push('Value-oriented price tier for student use.');
    }

    results.push({
      product: p,
      brandName: brandMap.get(p.brandId) || '—',
      score: Math.min(100, Math.max(0, score)),
      availableStock: available,
      reasons,
      tradeOffs,
    });
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 12);
}

export function generateBusinessInsights(params: {
  products: Product[];
  brands: Brand[];
  categories: Category[];
  devices: DeviceRecord[];
  lots: InventoryLot[];
  invoices: SalesInvoice[];
  purchaseOrders: PurchaseOrder[];
  serviceRequests: ServiceRequest[];
  warrantyClaims: WarrantyClaim[];
  branches: Branch[];
  staff: Staff[];
  branchId?: string;
}): GeneratedInsight[] {
  const insights: GeneratedInsight[] = [];
  const branchId = params.branchId || 'all';

  const reorders = calculateReorderRecommendations({
    products: params.products,
    variants: [],
    brands: params.brands,
    devices: params.devices,
    lots: params.lots,
    invoices: params.invoices,
    purchaseOrders: params.purchaseOrders,
    branchId,
  });

  const criticalReorders = reorders.filter((r) => r.priority === 'critical' || r.priority === 'high');
  if (criticalReorders.length > 0) {
    insights.push({
      id: 'insight-reorder-urgent',
      category: 'procurement',
      priority: criticalReorders.some((r) => r.priority === 'critical') ? 'critical' : 'high',
      title: `${criticalReorders.length} active product(s) require replenishment review`,
      metric: `${criticalReorders.length} SKUs`,
      observed: criticalReorders.slice(0, 3).map((r) => r.productName).join(', '),
      comparison: 'Below Reorder Point (demand × lead time + safety stock)',
      reason: 'Projected available stock (on-hand + incoming POs) cannot sustain recent sales velocity.',
      suggestedAction: 'Review Reorder Recommendations and convert approved items into draft Purchase Requisitions.',
      dataQuality: 'sufficient',
      link: '/reorder',
    });
  }

  const ageing = calculateInventoryAgeing({
    devices: params.devices,
    products: params.products,
    brands: params.brands,
    branchId,
  });
  const aged90 = ageing.summary['91-180'].count + ageing.summary['180+'].count;
  const aged90Value = ageing.summary['91-180'].value + ageing.summary['180+'].value;
  if (aged90 > 0) {
    insights.push({
      id: 'insight-ageing-90',
      category: 'stock',
      priority: 'medium',
      title: `${aged90} device(s) have remained unsold over 90 days`,
      metric: formatINR(aged90Value),
      observed: `${ageing.summary['91-180'].count} in 91–180d, ${ageing.summary['180+'].count} in 180d+`,
      comparison: 'Threshold: 90 days since acquisition date',
      reason: 'Capital is tied up in slow-moving serialised devices across showroom stockrooms.',
      suggestedAction: 'Review selling price, bundle offers, or inter-branch transfer opportunities.',
      dataQuality: 'sufficient',
      link: '/analytics/inventory',
    });
  }

  const attachment = calculateAccessoryAttachment({
    invoices: params.invoices,
    products: params.products,
    categories: params.categories,
    branches: params.branches,
    staff: params.staff,
    branchId,
  });
  if (attachment.eligibleInvoices > 0) {
    const lowestBranch = [...attachment.byBranch].sort((a, b) => a.rate - b.rate)[0];
    insights.push({
      id: 'insight-attachment',
      category: 'attachment',
      priority: attachment.attachmentRate < 40 ? 'high' : 'medium',
      title: `Accessory attachment rate stands at ${attachment.attachmentRate}%`,
      metric: `${attachment.attachedInvoices}/${attachment.eligibleInvoices} bills`,
      observed: lowestBranch
        ? `${lowestBranch.branchName} has the lowest rate (${lowestBranch.rate}%)`
        : `Avg accessory revenue: ${formatINR(attachment.avgAccessoryRevenue)}`,
      comparison: 'Calculated from co-purchased devices and compatible accessories',
      reason: 'Device sales without cases, screen protectors, or chargers represent missed basket value.',
      suggestedAction: 'Prompt compatible accessory suggestions inside Smart POS during checkout.',
      dataQuality: 'sufficient',
      link: '/analytics/attachment',
    });
  }

  const now = new Date();
  const overdueRepairs = params.serviceRequests.filter(
    (sr) =>
      (branchId === 'all' || sr.branchId === branchId) &&
      !['delivered', 'closed', 'cancelled', 'unrepairable'].includes(sr.status) &&
      isAfter(now, parseISO(sr.estimatedCompletion)),
  );
  if (overdueRepairs.length > 0) {
    insights.push({
      id: 'insight-overdue-repairs',
      category: 'service',
      priority: 'high',
      title: `${overdueRepairs.length} pending repair job(s) are past estimated completion`,
      metric: `${overdueRepairs.length} tickets`,
      observed: overdueRepairs.slice(0, 3).map((r) => `${r.ticketNo} (${r.model})`).join(', '),
      comparison: 'Compared against promised completion date',
      reason: 'Delayed repairs impact customer satisfaction and service centre turnaround metrics.',
      suggestedAction: 'Prioritise awaiting spare parts and technician workload rebalancing.',
      dataQuality: 'sufficient',
      link: '/service-requests',
    });
  }

  const openClaims = params.warrantyClaims.filter(
    (c) => (branchId === 'all' || c.branchId === branchId) && !['resolved', 'rejected'].includes(c.status),
  );
  if (openClaims.length > 0) {
    insights.push({
      id: 'insight-open-claims',
      category: 'service',
      priority: 'medium',
      title: `${openClaims.length} warranty claim(s) awaiting review or resolution`,
      metric: `${openClaims.length} open`,
      observed: openClaims.slice(0, 2).map((c) => c.claimNo).join(', '),
      comparison: 'Active customer warranty lifecycle',
      reason: 'Pending eligibility reviews slow down replacements and supplier RMA recovery.',
      suggestedAction: 'Complete inspection notes and assign repair or replacement resolution.',
      dataQuality: 'sufficient',
      link: '/warranty-claims',
    });
  }

  const prof = calculateProductProfitability({
    products: params.products,
    brands: params.brands,
    categories: params.categories,
    invoices: params.invoices,
    branchId,
  });
  const lowMarginHighRev = prof.filter((p) => p.netSales > 10000000 && p.marginPercent < 12);
  if (lowMarginHighRev.length > 0) {
    const top = lowMarginHighRev[0];
    insights.push({
      id: 'insight-low-margin',
      category: 'profitability',
      priority: 'medium',
      title: `${top.productName} drives high revenue at ${top.marginPercent}% gross margin`,
      metric: formatINR(top.netSales),
      observed: `Gross profit: ${formatINR(top.grossProfit)} across ${top.unitsSold} units`,
      comparison: `Discount impact: ${formatINR(top.discountImpact)}`,
      reason: 'Acquisition cost and applied discounts compress net contribution margin.',
      suggestedAction: 'Review discount approval thresholds and pair with higher-margin accessories.',
      dataQuality: 'sufficient',
      link: '/analytics/profitability',
    });
  }

  const recent30 = params.invoices.filter(
    (i) => i.paymentStatus !== 'void' && (branchId === 'all' || i.branchId === branchId) && isAfter(parseISO(i.date), subDays(now, 30)),
  );
  const prev30 = params.invoices.filter(
    (i) =>
      i.paymentStatus !== 'void' &&
      (branchId === 'all' || i.branchId === branchId) &&
      isAfter(parseISO(i.date), subDays(now, 60)) &&
      !isAfter(parseISO(i.date), subDays(now, 30)),
  );
  const rRev = recent30.reduce((s, i) => s + i.total, 0);
  const pRev = prev30.reduce((s, i) => s + i.total, 0);
  if (pRev > 0) {
    const pct = Math.round(((rRev - pRev) / pRev) * 1000) / 10;
    insights.push({
      id: 'insight-rev-trend',
      category: 'business_health',
      priority: pct < -5 ? 'high' : 'low',
      title: `30-day revenue is ${pct >= 0 ? 'up' : 'down'} ${Math.abs(pct)}% vs prior period`,
      metric: formatINR(rRev),
      observed: `${recent30.length} invoices in last 30 days`,
      comparison: `Previous 30 days: ${formatINR(pRev)} (${prev30.length} invoices)`,
      reason: 'Deterministic comparison of finalized demonstration invoices.',
      suggestedAction: pct >= 0 ? 'Ensure fast-moving SKUs stay replenished.' : 'Review branch footfall, enquiries, and promotional bundles.',
      dataQuality: 'sufficient',
      link: '/analytics/sales',
    });
  }

  return insights;
}

export interface AssistantDataContext {
  invoices: SalesInvoice[];
  products: Product[];
  brands: Brand[];
  categories: Category[];
  devices: DeviceRecord[];
  lots: InventoryLot[];
  purchaseOrders: PurchaseOrder[];
  purchaseInvoices: PurchaseInvoice[];
  serviceRequests: ServiceRequest[];
  warrantyClaims: WarrantyClaim[];
  branches: Branch[];
  staff: Staff[];
  branchId: string;
}

export function runLocalAssistantQuery(rawQuery: string, ctx: AssistantDataContext): AssistantMessage {
  const q = rawQuery.toLowerCase().trim();
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const monthPrefix = todayStr.slice(0, 7);
  const scopeInvoices = ctx.invoices.filter(
    (i) => i.paymentStatus !== 'void' && (ctx.branchId === 'all' || i.branchId === ctx.branchId),
  );
  const brandMap = new Map(ctx.brands.map((b) => [b.id, b.name]));
  const branchMap = new Map(ctx.branches.map((b) => [b.id, b.shortName]));

  const makeMsg = (partial: Omit<AssistantMessage, 'id' | 'timestamp' | 'role'>): AssistantMessage => ({
    id: uid(),
    timestamp: new Date().toISOString(),
    role: 'assistant',
    ...partial,
  });

  // 1. Today's sales
  if (q.includes('today') && (q.includes('sale') || q.includes('revenue') || q.includes('billing'))) {
    const todayInvs = scopeInvoices.filter((i) => i.date.slice(0, 10) === todayStr);
    const total = todayInvs.reduce((s, i) => s + i.total, 0);
    const profit = todayInvs.reduce((s, i) => s + i.grossProfit, 0);
    return makeMsg({
      content: `Today (${todayStr}), there are **${todayInvs.length}** recorded invoice(s) totaling **${formatINR(total)}** with an estimated gross profit of **${formatINR(profit)}**.`,
      periodLabel: `Business Date: ${todayStr}`,
      reportLink: '/invoices',
      reportLabel: 'Open Sales Invoices',
      dataRows: todayInvs.slice(0, 5).map((i) => ({ Invoice: i.invoiceNo, Total: formatINR(i.total), Status: i.paymentStatus })),
      columns: ['Invoice', 'Total', 'Status'],
      followUps: ['Show this month\'s revenue', 'Which branch has the highest revenue?', 'Show pending repair jobs'],
    });
  }

  // 2. Monthly revenue
  if (q.includes('month') && (q.includes('revenue') || q.includes('sale'))) {
    const monthInvs = scopeInvoices.filter((i) => i.date.slice(0, 7) === monthPrefix);
    const total = monthInvs.reduce((s, i) => s + i.total, 0);
    const profit = monthInvs.reduce((s, i) => s + i.grossProfit, 0);
    return makeMsg({
      content: `For **${monthPrefix}**, recorded revenue is **${formatINR(total)}** across **${monthInvs.length}** invoice(s), generating an estimated gross profit of **${formatINR(profit)}**.`,
      periodLabel: `Month: ${monthPrefix}`,
      reportLink: '/analytics/sales',
      reportLabel: 'View Sales Analytics',
      followUps: ['Which mobile brand has the highest sales?', 'What is the outstanding customer balance?'],
    });
  }

  // 3. Low stock / reorder
  if (q.includes('low') && q.includes('stock') || q.includes('purchase') && q.includes('review') || q.includes('reorder')) {
    const reorders = calculateReorderRecommendations({
      products: ctx.products,
      variants: [],
      brands: ctx.brands,
      devices: ctx.devices,
      lots: ctx.lots,
      invoices: ctx.invoices,
      purchaseOrders: ctx.purchaseOrders,
      branchId: ctx.branchId,
    });
    return makeMsg({
      content: `I found **${reorders.length}** product(s) at or below their calculated reorder point. Showing the top priority items below:`,
      periodLabel: 'Current live IndexedDB inventory',
      reportLink: '/reorder',
      reportLabel: 'Open Reorder Recommendations',
      dataRows: reorders.slice(0, 8).map((r) => ({
        Product: r.productName,
        Available: r.availableStock,
        Incoming: r.incomingQty,
        Suggested: r.suggestedQty,
        Priority: r.priority.toUpperCase(),
      })),
      columns: ['Product', 'Available', 'Incoming', 'Suggested', 'Priority'],
      followUps: ['Show upcoming purchase receipts', 'Which devices have been in stock for over 90 days?'],
    });
  }

  // 4. Highest selling brand
  if (q.includes('brand') && (q.includes('highest') || q.includes('top') || q.includes('best'))) {
    const agg = new Map<string, number>();
    for (const inv of scopeInvoices) {
      for (const l of inv.lines) {
        agg.set(l.brandName, (agg.get(l.brandName) || 0) + l.lineTotal);
      }
    }
    const sorted = Array.from(agg.entries()).sort((a, b) => b[1] - a[1]);
    return makeMsg({
      content: sorted.length
        ? `**${sorted[0][0]}** leads total recorded sales with **${formatINR(sorted[0][1])}** across the active history.`
        : 'No recorded brand sales found.',
      periodLabel: 'All recorded history (scoped branch)',
      reportLink: '/analytics/sales',
      reportLabel: 'Open Brand Performance',
      dataRows: sorted.slice(0, 6).map(([b, v]) => ({ Brand: b, Revenue: formatINR(v) })),
      columns: ['Brand', 'Revenue'],
      followUps: ['Show top-selling accessories', 'Which branch has the highest revenue?'],
    });
  }

  // 5. Devices in stock over 90 days
  if (q.includes('90') || q.includes('ageing') || q.includes('aging') || q.includes('old stock')) {
    const ageing = calculateInventoryAgeing({
      devices: ctx.devices,
      products: ctx.products,
      brands: ctx.brands,
      branchId: ctx.branchId,
    });
    const over90 = ageing.items.filter((i) => i.daysInStock > 90);
    return makeMsg({
      content: `There are **${over90.length}** tracked device(s) in stock for over 90 days, representing **${formatINR(over90.reduce((s, i) => s + i.value, 0))}** in acquisition value.`,
      periodLabel: 'As of today',
      reportLink: '/analytics/inventory',
      reportLabel: 'Open Inventory Ageing',
      dataRows: over90.slice(0, 8).map((i) => ({
        Ref: i.ref,
        Product: i.productName,
        Days: i.daysInStock,
        Value: formatINR(i.value),
      })),
      columns: ['Ref', 'Product', 'Days', 'Value'],
      followUps: ['Which products are low in stock?', 'Show this month\'s revenue'],
    });
  }

  // 6. Overdue repairs
  if (q.includes('overdue') && q.includes('repair')) {
    const overdue = ctx.serviceRequests.filter(
      (sr) =>
        (ctx.branchId === 'all' || sr.branchId === ctx.branchId) &&
        !['delivered', 'closed', 'cancelled', 'unrepairable'].includes(sr.status) &&
        isAfter(now, parseISO(sr.estimatedCompletion)),
    );
    return makeMsg({
      content: `There are **${overdue.length}** overdue repair ticket(s) past their estimated completion date.`,
      periodLabel: 'Active service queue',
      reportLink: '/service-requests',
      reportLabel: 'Open Service Requests',
      dataRows: overdue.slice(0, 8).map((r) => ({
        Ticket: r.ticketNo,
        Device: `${r.brand} ${r.model}`,
        Due: r.estimatedCompletion.slice(0, 10),
        Status: r.status,
      })),
      columns: ['Ticket', 'Device', 'Due', 'Status'],
      followUps: ['Show pending repair jobs', 'How many warranty claims are open?'],
    });
  }

  // 7. Pending repairs
  if (q.includes('repair') && (q.includes('pending') || q.includes('active') || q.includes('open') || q.includes('job'))) {
    const active = ctx.serviceRequests.filter(
      (sr) =>
        (ctx.branchId === 'all' || sr.branchId === ctx.branchId) &&
        !['delivered', 'closed', 'cancelled', 'unrepairable'].includes(sr.status),
    );
    return makeMsg({
      content: `There are **${active.length}** active repair job(s) currently in progress.`,
      periodLabel: 'Current service queue',
      reportLink: '/service-requests',
      reportLabel: 'Open Service Requests',
      dataRows: active.slice(0, 8).map((r) => ({
        Ticket: r.ticketNo,
        Customer: r.customerName,
        Device: r.model,
        Status: r.status,
      })),
      columns: ['Ticket', 'Customer', 'Device', 'Status'],
      followUps: ['Which repairs are overdue?', 'How many warranty claims are open?'],
    });
  }

  // 8. Completed repair profit
  if (q.includes('repair') && q.includes('profit')) {
    const done = ctx.serviceRequests
      .filter((r) => ['delivered', 'closed', 'ready'].includes(r.status))
      .map((r) => {
        const partCost = r.partsUsed.reduce((s, p) => s + p.unitCost * p.qty, 0);
        const profit = r.totalEstimate - r.taxAmount - partCost;
        return { Ticket: r.ticketNo, Device: r.model, Revenue: formatINR(r.totalEstimate), Profit: formatINR(profit), raw: profit };
      })
      .sort((a, b) => b.raw - a.raw);
    return makeMsg({
      content: done.length
        ? `Showing top completed repair services ranked by recorded gross profit (total estimate ex-tax minus spare part cost):`
        : 'No completed repair records found.',
      periodLabel: 'Completed repair tickets',
      reportLink: '/service-requests',
      reportLabel: 'Open Service Requests',
      dataRows: done.slice(0, 6).map(({ raw, ...rest }) => rest),
      columns: ['Ticket', 'Device', 'Revenue', 'Profit'],
    });
  }

  // 9. Open warranty claims
  if (q.includes('warranty') && q.includes('claim')) {
    const open = ctx.warrantyClaims.filter(
      (c) => (ctx.branchId === 'all' || c.branchId === ctx.branchId) && !['resolved', 'rejected'].includes(c.status),
    );
    return makeMsg({
      content: `There are **${open.length}** open warranty claim(s) currently active.`,
      periodLabel: 'Live warranty register',
      reportLink: '/warranty-claims',
      reportLabel: 'Open Warranty Claims',
      dataRows: open.slice(0, 8).map((c) => ({
        Claim: c.claimNo,
        Product: c.productName,
        Resolution: c.resolution,
        Status: c.status,
      })),
      columns: ['Claim', 'Product', 'Resolution', 'Status'],
    });
  }

  // 10. Highest revenue branch
  if (q.includes('branch') && (q.includes('highest') || q.includes('best') || q.includes('top') || q.includes('revenue'))) {
    const agg = new Map<string, number>();
    for (const inv of ctx.invoices.filter((i) => i.paymentStatus !== 'void')) {
      agg.set(inv.branchId, (agg.get(inv.branchId) || 0) + inv.total);
    }
    const sorted = Array.from(agg.entries())
      .map(([id, rev]) => ({ Branch: branchMap.get(id) || id, Revenue: formatINR(rev), raw: rev }))
      .sort((a, b) => b.raw - a.raw);
    return makeMsg({
      content: sorted.length
        ? `**${sorted[0].Branch}** has the highest recorded revenue at **${sorted[0].Revenue}**.`
        : 'No branch sales found.',
      periodLabel: 'All branches consolidated',
      reportLink: '/branches',
      reportLabel: 'View Branches',
      dataRows: sorted.map(({ raw, ...rest }) => rest),
      columns: ['Branch', 'Revenue'],
    });
  }

  // 11. Outstanding customer balance
  if (q.includes('customer') && (q.includes('outstanding') || q.includes('balance') || q.includes('receivable') || q.includes('due'))) {
    const unpaid = scopeInvoices.filter((i) => i.outstandingAmount > 0);
    const total = unpaid.reduce((s, i) => s + i.outstandingAmount, 0);
    return makeMsg({
      content: `Total outstanding customer receivables stand at **${formatINR(total)}** across **${unpaid.length}** invoice(s).`,
      periodLabel: 'Current open receivables',
      reportLink: '/receivables',
      reportLabel: 'Open Customer Receivables',
      dataRows: unpaid.slice(0, 6).map((i) => ({ Invoice: i.invoiceNo, Date: i.date.slice(0, 10), Due: formatINR(i.outstandingAmount) })),
      columns: ['Invoice', 'Date', 'Due'],
    });
  }

  // 12. Outstanding supplier balance
  if (q.includes('supplier') && (q.includes('outstanding') || q.includes('balance') || q.includes('payable') || q.includes('due'))) {
    const unpaid = ctx.purchaseInvoices.filter(
      (i) => (ctx.branchId === 'all' || i.branchId === ctx.branchId) && i.outstandingAmount > 0,
    );
    const total = unpaid.reduce((s, i) => s + i.outstandingAmount, 0);
    return makeMsg({
      content: `Total outstanding supplier payables stand at **${formatINR(total)}** across **${unpaid.length}** purchase invoice(s).`,
      periodLabel: 'Current open payables',
      reportLink: '/payables',
      reportLabel: 'Open Supplier Payables',
      dataRows: unpaid.slice(0, 6).map((i) => ({ Invoice: i.invNo, DueDate: i.dueDate.slice(0, 10), Due: formatINR(i.outstandingAmount) })),
      columns: ['Invoice', 'DueDate', 'Due'],
    });
  }

  // 13. Top-selling accessories
  if (q.includes('accessor')) {
    const accCatIds = new Set(ctx.categories.filter((c) => c.parentGroup === 'Mobile Accessories').map((c) => c.id));
    const accProdIds = new Set(ctx.products.filter((p) => accCatIds.has(p.categoryId)).map((p) => p.id));
    const agg = new Map<string, { name: string; qty: number; rev: number }>();
    for (const inv of scopeInvoices) {
      for (const l of inv.lines) {
        if (!accProdIds.has(l.productId)) continue;
        const cur = agg.get(l.productId) || { name: l.productName, qty: 0, rev: 0 };
        cur.qty += l.qty;
        cur.rev += l.lineTotal;
        agg.set(l.productId, cur);
      }
    }
    const sorted = Array.from(agg.values()).sort((a, b) => b.qty - a.qty);
    return makeMsg({
      content: sorted.length
        ? `Here are the top-selling mobile accessories ranked by units sold:`
        : 'No accessory sales recorded yet.',
      periodLabel: 'All recorded history',
      reportLink: '/analytics/attachment',
      reportLabel: 'Open Attachment Analysis',
      dataRows: sorted.slice(0, 6).map((x) => ({ Accessory: x.name, Units: x.qty, Revenue: formatINR(x.rev) })),
      columns: ['Accessory', 'Units', 'Revenue'],
    });
  }

  // 14. Upcoming purchase receipts
  if (q.includes('upcoming') && q.includes('purchase') || q.includes('incoming') || q.includes('receipt')) {
    const pending = ctx.purchaseOrders.filter(
      (po) =>
        (ctx.branchId === 'all' || po.branchId === ctx.branchId) &&
        ['approved', 'issued', 'partially_received'].includes(po.status),
    );
    return makeMsg({
      content: `There are **${pending.length}** open purchase order(s) awaiting receipt.`,
      periodLabel: 'Open PO pipeline',
      reportLink: '/purchase-orders',
      reportLabel: 'Open Purchase Orders',
      dataRows: pending.slice(0, 8).map((po) => ({
        PO: po.poNo,
        Expected: po.expectedDate.slice(0, 10),
        Total: formatINR(po.total),
        Status: po.status,
      })),
      columns: ['PO', 'Expected', 'Total', 'Status'],
    });
  }

  // Honest fallback
  return makeMsg({
    content:
      'I operate using **Local Intelligence — Demo** (deterministic IndexedDB queries, no external AI API or internet access). I can answer questions about:\n\n' +
      '• Today\'s sales or this month\'s revenue\n' +
      '• Low-stock products & reorder recommendations\n' +
      '• Top-selling mobile brands & accessories\n' +
      '• Devices in stock over 90 days (ageing)\n' +
      '• Pending or overdue repair jobs & repair profit\n' +
      '• Open warranty claims\n' +
      '• Branch revenue comparison\n' +
      '• Outstanding customer & supplier balances\n' +
      '• Upcoming purchase receipts',
    followUps: [
      'What are today\'s sales?',
      'Which products are low in stock?',
      'Which devices have been in stock for over 90 days?',
      'Show pending repair jobs',
    ],
  });
}
