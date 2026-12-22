import { addDays } from 'date-fns';
import { db, DB_VERSION } from './db';
import type {
  ActivityLog,
  PaymentMethod,
  RoleId,
  SalesInvoice,
  SalesLineItem,
  WarrantyRecord,
} from '@/types';
import { calculateInvoiceTotals } from '@/domain/pricing';
import { uid } from '@/utils/format';

export interface PostSalePayload {
  customerId: string;
  branchId: string;
  salespersonId: string;
  staffName: string;
  role: RoleId;
  lines: SalesLineItem[];
  serviceCharge?: number;
  deliveryCharge?: number;
  exchangeCreditId?: string;
  exchangeCreditAmount?: number;
  advanceId?: string;
  advanceAmount?: number;
  payments: Array<{ method: PaymentMethod; amount: number }>;
  notes?: string;
}

export async function postSmartPOSSale(payload: PostSalePayload): Promise<SalesInvoice> {
  return await db.transaction(
    'rw',
    [
      db.salesInvoices,
      db.devices,
      db.inventoryLots,
      db.stockMovements,
      db.warranties,
      db.payments,
      db.deviceExchanges,
      db.advances,
      db.loyaltyTransactions,
      db.customers,
      db.activityLogs,
      db.branches,
    ],
    async () => {
      const now = new Date().toISOString();
      const customer = await db.customers.get(payload.customerId);
      if (!customer) throw new Error('Selected customer not found.');
      const branch = await db.branches.get(payload.branchId);
      if (!branch) throw new Error('Selected branch not found.');

      // Revalidate stock & device eligibility
      for (const line of payload.lines) {
        if (line.trackingType === 'imei' || line.trackingType === 'serial') {
          if (!line.deviceId) {
            throw new Error(`Select a physical IMEI/Serial device for "${line.productName}".`);
          }
          const device = await db.devices.get(line.deviceId);
          if (!device) throw new Error(`Device ${line.deviceRef} not found.`);
          if (device.status !== 'available' && device.status !== 'refurbished') {
            throw new Error(`Device ${device.imei1 || device.serialNumber || device.deviceCode} is not available (status: ${device.status}).`);
          }
        } else {
          const lots = await db.inventoryLots
            .where('productId')
            .equals(line.productId)
            .filter((l) => l.branchId === payload.branchId && l.condition === 'new')
            .toArray();
          const available = lots.reduce((s, l) => s + Math.max(0, l.physicalQty - l.reservedQty), 0);
          if (available < line.qty) {
            throw new Error(`Insufficient stock for "${line.productName}" (available: ${available}, required: ${line.qty}).`);
          }
        }
      }

      // Validate exchange credit cannot be reused
      let exchangeApplied = 0;
      if (payload.exchangeCreditId) {
        const exc = await db.deviceExchanges.get(payload.exchangeCreditId);
        if (!exc || exc.creditUsed || exc.status !== 'credit_available') {
          throw new Error('Selected exchange credit is unavailable or has already been used.');
        }
        exchangeApplied = exc.approvedValue;
      }

      // Validate advance balance
      let advanceApplied = 0;
      if (payload.advanceId && payload.advanceAmount && payload.advanceAmount > 0) {
        const adv = await db.advances.get(payload.advanceId);
        if (!adv || adv.availableBalance < payload.advanceAmount) {
          throw new Error('Insufficient customer advance balance.');
        }
        advanceApplied = payload.advanceAmount;
      }

      const paidTotal = payload.payments.reduce((s, p) => s + p.amount, 0);
      const totals = calculateInvoiceTotals({
        lines: payload.lines,
        serviceCharge: payload.serviceCharge,
        deliveryCharge: payload.deliveryCharge,
        exchangeCredit: exchangeApplied,
        advanceApplied,
        paidAmount: paidTotal,
      });

      const count = await db.salesInvoices.count();
      const invoiceNo = `${branch.invoicePrefix}-INV-${1001 + count}`;
      const invoiceId = uid();

      const invoice: SalesInvoice = {
        id: invoiceId,
        invoiceNo,
        date: now,
        dueDate: addDays(new Date(), 15).toISOString(),
        customerId: payload.customerId,
        branchId: payload.branchId,
        salespersonId: payload.salespersonId,
        lines: payload.lines,
        subtotal: totals.subtotal,
        discountTotal: totals.discountTotal,
        taxTotal: totals.taxTotal,
        serviceCharge: totals.serviceCharge,
        deliveryCharge: totals.deliveryCharge,
        total: totals.total,
        exchangeCreditApplied: totals.exchangeCreditApplied,
        exchangeCreditId: payload.exchangeCreditId,
        advanceApplied: totals.advanceApplied,
        advanceId: payload.advanceId,
        payableAmount: totals.payableAmount,
        paidAmount: totals.paidAmount,
        outstandingAmount: totals.outstandingAmount,
        paymentStatus: totals.outstandingAmount === 0 ? 'paid' : totals.paidAmount > 0 ? 'partial' : 'unpaid',
        costOfGoods: totals.costOfGoods,
        grossProfit: totals.grossProfit,
        notes: payload.notes,
        isDemo: true,
      };

      await db.salesInvoices.add(invoice);

      // Update devices, lots, movements, and create warranties
      for (const line of payload.lines) {
        if ((line.trackingType === 'imei' || line.trackingType === 'serial') && line.deviceId) {
          await db.devices.update(line.deviceId, {
            status: 'sold',
            customerId: payload.customerId,
            salesInvoiceId: invoiceId,
            soldDate: now,
            warrantyStatus: line.warrantyMonths > 0 ? 'active' : 'not_started',
          });
        } else {
          let remaining = line.qty;
          const lots = await db.inventoryLots
            .where('productId')
            .equals(line.productId)
            .filter((l) => l.branchId === payload.branchId && l.condition === 'new')
            .toArray();
          for (const lot of lots) {
            if (remaining <= 0) break;
            const avail = Math.max(0, lot.physicalQty - lot.reservedQty);
            const take = Math.min(avail, remaining);
            if (take > 0) {
              await db.inventoryLots.update(lot.id, { physicalQty: lot.physicalQty - take });
              remaining -= take;
            }
          }
        }

        await db.stockMovements.add({
          id: uid(),
          movementRef: `MOV-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 99)}`,
          timestamp: now,
          productId: line.productId,
          variantId: line.variantId,
          deviceId: line.deviceId,
          deviceRef: line.deviceRef,
          qty: line.qty,
          fromLocation: branch.shortName,
          toLocation: customer.name,
          type: 'sales_issue',
          referenceDoc: invoiceNo,
          branchId: payload.branchId,
          staffName: payload.staffName,
        });

        if (line.warrantyMonths > 0) {
          const w: WarrantyRecord = {
            id: uid(),
            warrantyNo: `WAR-${Date.now().toString().slice(-5)}-${Math.floor(Math.random() * 99)}`,
            customerId: payload.customerId,
            invoiceId,
            invoiceNo,
            productId: line.productId,
            productName: line.productName,
            brandName: line.brandName,
            model: line.sku,
            deviceId: line.deviceId,
            deviceRef: line.deviceRef || line.sku,
            branchId: payload.branchId,
            providerType: 'manufacturer',
            startDate: now,
            expiryDate: addDays(new Date(), line.warrantyMonths * 30).toISOString(),
            coverageNotes: `${line.warrantyMonths} demonstration months limited hardware coverage.`,
            status: 'active',
          };
          await db.warranties.add(w);
        }
      }

      // Mark exchange credit as used
      if (payload.exchangeCreditId && exchangeApplied > 0) {
        await db.deviceExchanges.update(payload.exchangeCreditId, {
          creditUsed: true,
          status: 'allocated',
          allocatedInvoiceId: invoiceId,
        });
      }

      // Deduct advance balance
      if (payload.advanceId && advanceApplied > 0) {
        const adv = await db.advances.get(payload.advanceId);
        if (adv) {
          await db.advances.update(adv.id, {
            allocatedAmount: adv.allocatedAmount + advanceApplied,
            availableBalance: adv.availableBalance - advanceApplied,
          });
        }
      }

      // Record split payments
      for (const pmt of payload.payments) {
        if (pmt.amount <= 0) continue;
        await db.payments.add({
          id: uid(),
          receiptNo: `RCPT-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 99)}`,
          date: now,
          direction: 'inbound',
          entityType: 'customer',
          entityId: payload.customerId,
          entityName: customer.name,
          referenceDocId: invoiceId,
          referenceDocNo: invoiceNo,
          method: pmt.method,
          amount: pmt.amount,
          branchId: payload.branchId,
          staffName: payload.staffName,
        });
      }

      // Award loyalty points
      const earnedPts = Math.floor(totals.total / 100000) * 10;
      if (earnedPts > 0) {
        await db.loyaltyTransactions.add({
          id: uid(),
          customerId: payload.customerId,
          date: now,
          type: 'earned',
          points: earnedPts,
          referenceDoc: invoiceNo,
          notes: 'Earned on Smart POS invoice',
        });
        await db.customers.update(payload.customerId, {
          loyaltyPoints: (customer.loyaltyPoints || 0) + earnedPts,
        });
      }

      const log: ActivityLog = {
        id: uid(),
        timestamp: now,
        staffName: payload.staffName,
        role: payload.role,
        entityType: 'SalesInvoice',
        entityRef: invoiceNo,
        action: 'Finalized',
        summary: `Posted sale for ${customer.name} (${payload.lines.length} item(s)).`,
      };
      await db.activityLogs.add(log);

      return invoice;
    },
  );
}

export async function exportDatabaseBackup(): Promise<string> {
  const payload: Record<string, unknown> = {
    schemaVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'LEO Smart Retail',
    tables: {},
  };
  const tablesObj: Record<string, unknown[]> = {};
  for (const table of db.tables) {
    tablesObj[table.name] = await table.toArray();
  }
  payload.tables = tablesObj;
  return JSON.stringify(payload, null, 2);
}

export async function restoreDatabaseBackup(jsonText: string): Promise<{ tableCount: number; recordCount: number }> {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || !parsed.tables || !parsed.schemaVersion) {
    throw new Error('Invalid backup file format. Expected versioned LEO Smart Retail JSON.');
  }
  let recordCount = 0;
  let tableCount = 0;
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      const rows = parsed.tables[table.name];
      if (Array.isArray(rows)) {
        await table.clear();
        if (rows.length > 0) {
          await table.bulkPut(rows);
          recordCount += rows.length;
        }
        tableCount++;
      }
    }
  });
  return { tableCount, recordCount };
}
