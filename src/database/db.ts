import Dexie, { type Table } from 'dexie';
import type {
  ActivityLog,
  AppSettings,
  AssistantMessage,
  Branch,
  Brand,
  CashCounterSession,
  Category,
  Customer,
  CustomerAdvance,
  DamageRecord,
  DeviceExchange,
  DeviceRecord,
  DiscountApproval,
  Enquiry,
  Expense,
  GoodsReceipt,
  IntelligenceInsightFeedback,
  InventoryLot,
  LoyaltyTransaction,
  NotificationItem,
  PaymentRecord,
  Product,
  ProductBundle,
  ProductCompatibility,
  ProductVariant,
  PurchaseInvoice,
  PurchaseOrder,
  PurchaseRequisition,
  PurchaseReturn,
  Quotation,
  RefurbishmentRecord,
  Reservation,
  SalesInvoice,
  SalesOrder,
  SalesReturn,
  ServiceRequest,
  SparePart,
  Staff,
  StockAudit,
  StockMovement,
  StockTransfer,
  Supplier,
  SupplierRMA,
  Warehouse,
  WarrantyClaim,
  WarrantyRecord,
} from '@/types';

export class LeoDatabase extends Dexie {
  settings!: Table<AppSettings, string>;
  branches!: Table<Branch, string>;
  warehouses!: Table<Warehouse, string>;
  staff!: Table<Staff, string>;
  brands!: Table<Brand, string>;
  categories!: Table<Category, string>;
  products!: Table<Product, string>;
  variants!: Table<ProductVariant, string>;
  devices!: Table<DeviceRecord, string>;
  inventoryLots!: Table<InventoryLot, string>;
  stockMovements!: Table<StockMovement, string>;
  compatibilities!: Table<ProductCompatibility, string>;
  bundles!: Table<ProductBundle, string>;
  customers!: Table<Customer, string>;
  enquiries!: Table<Enquiry, string>;
  quotations!: Table<Quotation, string>;
  salesOrders!: Table<SalesOrder, string>;
  salesInvoices!: Table<SalesInvoice, string>;
  payments!: Table<PaymentRecord, string>;
  salesReturns!: Table<SalesReturn, string>;
  reservations!: Table<Reservation, string>;
  advances!: Table<CustomerAdvance, string>;
  loyaltyTransactions!: Table<LoyaltyTransaction, string>;
  discountApprovals!: Table<DiscountApproval, string>;
  deviceExchanges!: Table<DeviceExchange, string>;
  refurbishments!: Table<RefurbishmentRecord, string>;
  suppliers!: Table<Supplier, string>;
  purchaseRequisitions!: Table<PurchaseRequisition, string>;
  purchaseOrders!: Table<PurchaseOrder, string>;
  goodsReceipts!: Table<GoodsReceipt, string>;
  purchaseInvoices!: Table<PurchaseInvoice, string>;
  purchaseReturns!: Table<PurchaseReturn, string>;
  stockTransfers!: Table<StockTransfer, string>;
  stockAudits!: Table<StockAudit, string>;
  damageRecords!: Table<DamageRecord, string>;
  spareParts!: Table<SparePart, string>;
  serviceRequests!: Table<ServiceRequest, string>;
  warranties!: Table<WarrantyRecord, string>;
  warrantyClaims!: Table<WarrantyClaim, string>;
  supplierRMAs!: Table<SupplierRMA, string>;
  expenses!: Table<Expense, string>;
  cashCounters!: Table<CashCounterSession, string>;
  notifications!: Table<NotificationItem, string>;
  activityLogs!: Table<ActivityLog, string>;
  insightFeedback!: Table<IntelligenceInsightFeedback, string>;
  assistantHistory!: Table<AssistantMessage, string>;

  constructor() {
    super('leo_smart_retail_db');
    this.version(1).stores({
      settings: 'id',
      branches: 'id, code, isActive',
      warehouses: 'id, code, branchId, type',
      staff: 'id, employeeId, roleId, branchId, isActive',
      brands: 'id, code, name, isActive',
      categories: 'id, code, parentGroup, isActive',
      products: 'id, sku, barcode, brandId, categoryId, trackingType, isActive',
      variants: 'id, productId, sku, barcode, isActive',
      devices: 'id, deviceCode, imei1, serialNumber, productId, variantId, branchId, warehouseId, status, customerId, salesInvoiceId',
      inventoryLots: 'id, productId, variantId, branchId, warehouseId, batchCode, condition',
      stockMovements: 'id, movementRef, timestamp, productId, deviceId, type, branchId',
      compatibilities: 'id, sourceProductId, sourceCategoryId, accessoryProductId',
      bundles: 'id, code, isActive',
      customers: 'id, code, name, phone, city, type',
      enquiries: 'id, ref, customerId, branchId, status, date',
      quotations: 'id, quoteNo, customerId, branchId, status, date',
      salesOrders: 'id, orderNo, customerId, branchId, status, date',
      salesInvoices: 'id, invoiceNo, date, customerId, branchId, salespersonId, paymentStatus',
      payments: 'id, receiptNo, date, direction, entityType, entityId, method, branchId',
      salesReturns: 'id, returnNo, date, invoiceId, customerId, status',
      reservations: 'id, ref, customerId, branchId, productId, status, expiryDate',
      advances: 'id, receiptNo, customerId, branchId, date',
      loyaltyTransactions: 'id, customerId, date, type',
      discountApprovals: 'id, ref, date, status',
      deviceExchanges: 'id, exchangeNo, date, customerId, branchId, status, creditUsed',
      refurbishments: 'id, ref, branchId, status, exchangeId',
      suppliers: 'id, code, name, category, isActive',
      purchaseRequisitions: 'id, reqNo, date, productId, branchId, status, source',
      purchaseOrders: 'id, poNo, supplierId, branchId, status, date',
      goodsReceipts: 'id, grnNo, poId, supplierId, branchId, date',
      purchaseInvoices: 'id, invNo, supplierId, branchId, status, dueDate',
      purchaseReturns: 'id, returnNo, supplierId, branchId, status',
      stockTransfers: 'id, transferNo, fromBranchId, toBranchId, status, date',
      stockAudits: 'id, auditNo, branchId, status, date',
      damageRecords: 'id, ref, branchId, productId, status',
      spareParts: 'id, code, category, branchId, supplierId',
      serviceRequests: 'id, ticketNo, date, customerId, branchId, technicianId, status',
      warranties: 'id, warrantyNo, customerId, invoiceId, deviceId, deviceRef, status, expiryDate',
      warrantyClaims: 'id, claimNo, warrantyId, customerId, branchId, status',
      supplierRMAs: 'id, rmaNo, supplierId, branchId, status',
      expenses: 'id, expenseNo, date, branchId, category, status',
      cashCounters: 'id, sessionNo, branchId, date, status',
      notifications: 'id, type, priority, isRead, isDismissed, createdAt',
      activityLogs: 'id, timestamp, entityType, entityRef, action',
      insightFeedback: 'insightId, status',
      assistantHistory: 'id, timestamp, role',
    });
  }
}

export const db = new LeoDatabase();

export const DB_VERSION = '1.0.0';
