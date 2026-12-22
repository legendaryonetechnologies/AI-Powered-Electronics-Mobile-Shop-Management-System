// ============================================================
// LEO Smart Retail — Core Domain Types
// Monetary values are stored as INTEGER PAISE (₹1 = 100 paise)
// ============================================================

export type UUID = string;
export type ISODate = string;
export type Paise = number;

export type TrackingType = 'imei' | 'serial' | 'batch' | 'quantity';

export type DeviceStatus =
  | 'available'
  | 'reserved'
  | 'sold'
  | 'in_transit'
  | 'customer_return'
  | 'under_inspection'
  | 'under_repair'
  | 'refurbished'
  | 'damaged'
  | 'supplier_rma'
  | 'quarantined'
  | 'archived';

export type RoleId =
  | 'owner'
  | 'manager'
  | 'sales'
  | 'billing'
  | 'inventory'
  | 'purchase'
  | 'technician'
  | 'accountant'
  | 'admin';

export type PermissionKey =
  | 'view_cost'
  | 'create_sale'
  | 'finalize_invoice'
  | 'approve_discount'
  | 'register_device'
  | 'adjust_stock'
  | 'manage_purchasing'
  | 'approve_exchange'
  | 'manage_repair'
  | 'manage_warranty'
  | 'view_finance'
  | 'view_intelligence'
  | 'manage_settings'
  | 'backup_restore';

export type PaymentMethod =
  | 'cash'
  | 'upi'
  | 'debit_card'
  | 'credit_card'
  | 'bank_transfer'
  | 'cheque';

export interface Branch {
  id: UUID;
  code: string;
  name: string;
  shortName: string;
  city: string;
  address: string;
  managerName: string;
  phone: string;
  email: string;
  businessHours: string;
  invoicePrefix: string;
  hasServiceCenter: boolean;
  isActive: boolean;
}

export interface Warehouse {
  id: UUID;
  code: string;
  name: string;
  branchId: UUID;
  type: 'main' | 'showroom' | 'distribution' | 'service_parts';
  address: string;
  isActive: boolean;
}

export interface Staff {
  id: UUID;
  employeeId: string;
  name: string;
  roleId: RoleId;
  designation: string;
  branchId: UUID;
  counter?: string;
  specialization?: string;
  phone: string;
  email: string;
  activeAssignments?: number;
  completedRepairs?: number;
  reworkCount?: number;
  isActive: boolean;
}

export interface TaxCategory {
  id: UUID;
  name: string;
  ratePercent: number;
  code: string;
  description: string;
}

export interface Brand {
  id: UUID;
  name: string;
  code: string;
  categories: string[];
  manufacturerInfo: string;
  warrantyPolicy: string;
  supplierIds: UUID[];
  isActive: boolean;
}

export interface Category {
  id: UUID;
  name: string;
  code: string;
  parentGroup: string;
  defaultTracking: TrackingType;
  defaultWarrantyMonths: number;
  defaultTaxRate: number;
  defaultReorderLevel: number;
  unit: string;
  specTemplate: 'smartphone' | 'laptop' | 'tv' | 'accessory' | 'appliance' | 'smart_device' | 'gaming' | 'spare_part';
  isActive: boolean;
}

export interface ProductSpecification {
  os?: string;
  processor?: string;
  ram?: string;
  storage?: string;
  displaySize?: string;
  displayType?: string;
  battery?: string;
  chargingConnector?: string;
  chargingPower?: string;
  camera?: string;
  connectivity?: string;
  sim?: string;
  dimensions?: string;
  color?: string;
  graphics?: string;
  keyboard?: string;
  resolution?: string;
  panelType?: string;
  refreshRate?: string;
  compatibility?: string;
  connectorType?: string;
  powerRating?: string;
  cableLength?: string;
  material?: string;
  weight?: string;
}

export interface Product {
  id: UUID;
  sku: string;
  barcode: string;
  name: string;
  brandId: UUID;
  model: string;
  categoryId: UUID;
  description: string;
  releaseYear: number;
  trackingType: TrackingType;
  taxRatePercent: number;
  warrantyMonths: number;
  supplierId: UUID;
  discountEligible: boolean;
  serviceEligible: boolean;
  specs: ProductSpecification;
  purchaseCost: Paise;
  sellingPrice: Paise;
  mrp: Paise;
  thumbnail: string;
  notes?: string;
  isActive: boolean;
  isDiscontinued?: boolean;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface ProductVariant {
  id: UUID;
  productId: UUID;
  sku: string;
  barcode: string;
  name: string;
  attributes: Record<string, string>;
  purchaseCost: Paise;
  sellingPrice: Paise;
  mrp: Paise;
  reorderLevel: number;
  safetyStock: number;
  warrantyMonths: number;
  leadTimeDays: number;
  thumbnail?: string;
  isActive: boolean;
}

export interface DeviceRecord {
  id: UUID;
  deviceCode: string;
  imei1?: string;
  imei2?: string;
  serialNumber?: string;
  productId: UUID;
  variantId: UUID;
  purchaseInvoiceId?: UUID;
  goodsReceiptId?: UUID;
  supplierId?: UUID;
  acquisitionCost: Paise;
  branchId: UUID;
  warehouseId: UUID;
  receivedDate: ISODate;
  warrantyMonths: number;
  warrantyStatus: 'not_started' | 'active' | 'expired' | 'void';
  status: DeviceStatus;
  condition: 'new' | 'used' | 'refurbished' | 'damaged';
  customerId?: UUID;
  salesInvoiceId?: UUID;
  soldDate?: ISODate;
  notes?: string;
}

export interface InventoryLot {
  id: UUID;
  productId: UUID;
  variantId: UUID;
  branchId: UUID;
  warehouseId: UUID;
  batchCode: string;
  physicalQty: number;
  reservedQty: number;
  avgCost: Paise;
  reorderLevel: number;
  supplierId?: UUID;
  receivedDate: ISODate;
  condition: 'new' | 'damaged' | 'refurbished';
}

export type StockMovementType =
  | 'opening_stock'
  | 'purchase_receipt'
  | 'sales_issue'
  | 'reservation'
  | 'reservation_release'
  | 'sales_return'
  | 'purchase_return'
  | 'transfer_dispatch'
  | 'transfer_receipt'
  | 'repair_part_issue'
  | 'repair_part_return'
  | 'exchange_receipt'
  | 'refurbishment_transfer'
  | 'supplier_rma_dispatch'
  | 'rma_receipt'
  | 'damage_reclassification'
  | 'stock_adjustment'
  | 'write_off';

export interface StockMovement {
  id: UUID;
  movementRef: string;
  timestamp: ISODate;
  productId: UUID;
  variantId?: UUID;
  deviceId?: UUID;
  deviceRef?: string;
  qty: number;
  fromLocation: string;
  toLocation: string;
  type: StockMovementType;
  referenceDoc: string;
  branchId: UUID;
  staffName: string;
  notes?: string;
}

export interface ProductCompatibility {
  id: UUID;
  sourceProductId?: UUID;
  sourceCategoryId: UUID;
  accessoryProductId: UUID;
  connectorMatch?: string;
  reason: string;
  priority: number;
}

export interface ProductBundle {
  id: UUID;
  code: string;
  name: string;
  description: string;
  components: Array<{
    productId: UUID;
    variantId?: UUID;
    qty: number;
  }>;
  bundlePrice: Paise;
  discountPercent: number;
  branchIds: UUID[];
  effectiveFrom: ISODate;
  effectiveTo: ISODate;
  isActive: boolean;
}

export interface Customer {
  id: UUID;
  code: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  type: 'retail' | 'corporate' | 'reseller' | 'vip';
  preferredBrands: string[];
  preferredCategories: string[];
  creditLimit: Paise;
  loyaltyPoints: number;
  notes?: string;
  isActive: boolean;
  createdAt: ISODate;
}

export interface Enquiry {
  id: UUID;
  ref: string;
  customerId?: UUID;
  customerName: string;
  phone: string;
  date: ISODate;
  categoryId: UUID;
  preferredBrandId?: UUID;
  preferredModel: string;
  budgetMin: Paise;
  budgetMax: Paise;
  desiredSpecs?: string;
  timeline: string;
  assignedStaffId: UUID;
  branchId: UUID;
  followUpDate: ISODate;
  source: 'walk_in' | 'phone' | 'referral' | 'repeat' | 'enquiry_form';
  status: 'new' | 'contacted' | 'suggested' | 'quoted' | 'negotiation' | 'converted' | 'lost' | 'closed';
  notes?: string;
}

export interface SalesLineItem {
  id: UUID;
  productId: UUID;
  variantId?: UUID;
  productName: string;
  variantName: string;
  sku: string;
  brandName: string;
  trackingType: TrackingType;
  deviceId?: UUID;
  deviceRef?: string;
  qty: number;
  unitCost: Paise;
  unitPrice: Paise;
  discountAmount: Paise;
  taxRatePercent: number;
  taxAmount: Paise;
  lineTotal: Paise;
  warrantyMonths: number;
  bundleId?: UUID;
}

export interface Quotation {
  id: UUID;
  quoteNo: string;
  customerId: UUID;
  branchId: UUID;
  staffId: UUID;
  date: ISODate;
  expiryDate: ISODate;
  lines: SalesLineItem[];
  subtotal: Paise;
  discountTotal: Paise;
  taxTotal: Paise;
  serviceCharge: Paise;
  total: Paise;
  status: 'draft' | 'sent' | 'accepted' | 'converted' | 'expired' | 'cancelled';
  paymentTerms: string;
  notes?: string;
}

export interface SalesOrder {
  id: UUID;
  orderNo: string;
  customerId: UUID;
  branchId: UUID;
  staffId: UUID;
  date: ISODate;
  expectedDate: ISODate;
  lines: SalesLineItem[];
  subtotal: Paise;
  discountTotal: Paise;
  taxTotal: Paise;
  total: Paise;
  status: 'draft' | 'confirmed' | 'allocated' | 'ready' | 'dispatched' | 'delivered' | 'completed' | 'on_hold' | 'cancelled';
  quotationId?: UUID;
  notes?: string;
}

export interface SalesInvoice {
  id: UUID;
  invoiceNo: string;
  date: ISODate;
  dueDate: ISODate;
  customerId: UUID;
  branchId: UUID;
  salespersonId: UUID;
  lines: SalesLineItem[];
  subtotal: Paise;
  discountTotal: Paise;
  taxTotal: Paise;
  serviceCharge: Paise;
  deliveryCharge: Paise;
  total: Paise;
  exchangeCreditApplied: Paise;
  exchangeCreditId?: UUID;
  advanceApplied: Paise;
  advanceId?: UUID;
  payableAmount: Paise;
  paidAmount: Paise;
  outstandingAmount: Paise;
  paymentStatus: 'paid' | 'partial' | 'unpaid' | 'refunded' | 'void';
  costOfGoods: Paise;
  grossProfit: Paise;
  notes?: string;
  isDemo: true;
}

export interface PaymentRecord {
  id: UUID;
  receiptNo: string;
  date: ISODate;
  direction: 'inbound' | 'outbound';
  entityType: 'customer' | 'supplier' | 'service' | 'advance' | 'expense';
  entityId: UUID;
  entityName: string;
  referenceDocId?: UUID;
  referenceDocNo?: string;
  method: PaymentMethod;
  amount: Paise;
  branchId: UUID;
  staffName: string;
  notes?: string;
}

export interface SalesReturn {
  id: UUID;
  returnNo: string;
  date: ISODate;
  invoiceId: UUID;
  invoiceNo: string;
  customerId: UUID;
  branchId: UUID;
  productId: UUID;
  variantId?: UUID;
  deviceId?: UUID;
  deviceRef?: string;
  qty: number;
  reason: 'incorrect_product' | 'incorrect_variant' | 'damaged' | 'defective' | 'customer_return' | 'warranty_replacement';
  condition: string;
  returnValue: Paise;
  refundAmount: Paise;
  disposition: 'inspection' | 'restock' | 'refurbish' | 'damaged' | 'supplier_rma';
  status: 'pending' | 'approved' | 'completed' | 'rejected';
  notes?: string;
}

export interface Reservation {
  id: UUID;
  ref: string;
  customerId: UUID;
  branchId: UUID;
  productId: UUID;
  variantId?: UUID;
  deviceId?: UUID;
  deviceRef?: string;
  qty: number;
  reservedDate: ISODate;
  expiryDate: ISODate;
  quotedPrice: Paise;
  advanceAmount: Paise;
  staffId: UUID;
  status: 'active' | 'converted' | 'expired' | 'released' | 'cancelled';
  notes?: string;
}

export interface CustomerAdvance {
  id: UUID;
  receiptNo: string;
  customerId: UUID;
  branchId: UUID;
  date: ISODate;
  method: PaymentMethod;
  originalAmount: Paise;
  allocatedAmount: Paise;
  refundedAmount: Paise;
  availableBalance: Paise;
  relatedRef?: string;
  notes?: string;
}

export interface LoyaltyTransaction {
  id: UUID;
  customerId: UUID;
  date: ISODate;
  type: 'earned' | 'redeemed' | 'reversed' | 'adjusted' | 'expired';
  points: number;
  referenceDoc?: string;
  notes?: string;
}

export interface DiscountApproval {
  id: UUID;
  ref: string;
  date: ISODate;
  requestedBy: UUID;
  productName: string;
  acquisitionCost: Paise;
  proposedPrice: Paise;
  requestedDiscountPercent: number;
  thresholdPercent: number;
  reason: string;
  approverId?: UUID;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  notes?: string;
}

export interface DeviceExchange {
  id: UUID;
  exchangeNo: string;
  date: ISODate;
  customerId: UUID;
  branchId: UUID;
  category: string;
  brand: string;
  model: string;
  ram: string;
  storage: string;
  color: string;
  deviceRef: string;
  ageMonths: number;
  bodyCondition: 'excellent' | 'good' | 'fair' | 'poor';
  displayCondition: 'excellent' | 'good' | 'fair' | 'poor';
  batteryHealth: string;
  cameraOk: boolean;
  speakerMicOk: boolean;
  chargingOk: boolean;
  accessoriesIncluded: string;
  hasOriginalInvoice: boolean;
  grade: 'A' | 'B' | 'C' | 'D';
  baseValue: Paise;
  ageDeduction: Paise;
  conditionDeduction: Paise;
  repairDeduction: Paise;
  accessoryAdjustment: Paise;
  marginDeduction: Paise;
  estimatedValue: Paise;
  approvedValue: Paise;
  evaluatorName: string;
  status: 'intake' | 'assessed' | 'approved' | 'credit_available' | 'allocated' | 'closed' | 'rejected';
  creditUsed: boolean;
  allocatedInvoiceId?: UUID;
  ownershipChecklist: {
    declarationConfirmed: boolean;
    identifierRecorded: boolean;
    conditionRecorded: boolean;
    backupConfirmed: boolean;
    accountRemovalConfirmed: boolean;
    dataWipeConfirmed: boolean;
    accessRestrictionsNoted: boolean;
  };
  notes?: string;
}

export interface RefurbishmentRecord {
  id: UUID;
  ref: string;
  exchangeId?: UUID;
  deviceRef: string;
  brand: string;
  model: string;
  branchId: UUID;
  source: 'exchange' | 'customer_return' | 'warranty_recovery';
  acquisitionCost: Paise;
  sparePartCost: Paise;
  laborCost: Paise;
  otherCost: Paise;
  totalCost: Paise;
  finalGrade: 'A' | 'B' | 'C';
  sellingPrice: Paise;
  warrantyMonths: number;
  requiredRepairs: string;
  qualityPassed: boolean;
  status: 'acquired' | 'awaiting_inspection' | 'under_refurbishment' | 'quality_check' | 'available' | 'sold' | 'quarantined' | 'rejected';
  updatedAt: ISODate;
}

export interface Supplier {
  id: UUID;
  code: string;
  name: string;
  category: 'smartphone_distributor' | 'electronics_wholesaler' | 'accessory_supplier' | 'hardware_supplier' | 'spare_parts' | 'appliance_distributor';
  contactPerson: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  supportedBrands: string[];
  paymentTermsDays: number;
  leadTimeDays: number;
  creditLimit: Paise;
  openingBalance: Paise;
  notes?: string;
  isActive: boolean;
}

export interface PurchaseRequisition {
  id: UUID;
  reqNo: string;
  date: ISODate;
  requiredDate: ISODate;
  productId: UUID;
  variantId?: UUID;
  productName: string;
  branchId: UUID;
  supplierId: UUID;
  availableStock: number;
  reservedQty: number;
  incomingQty: number;
  suggestedQty: number;
  priority: 'critical' | 'high' | 'medium' | 'low';
  reason: string;
  status: 'draft' | 'pending_approval' | 'approved' | 'converted' | 'fulfilled' | 'cancelled';
  source: 'manual' | 'intelligence';
}

export interface PurchaseOrderLine {
  productId: UUID;
  variantId?: UUID;
  productName: string;
  sku: string;
  orderedQty: number;
  receivedQty: number;
  unitCost: Paise;
  discount: Paise;
  taxRatePercent: number;
  lineTotal: Paise;
}

export interface PurchaseOrder {
  id: UUID;
  poNo: string;
  supplierId: UUID;
  branchId: UUID;
  warehouseId: UUID;
  requisitionId?: UUID;
  date: ISODate;
  expectedDate: ISODate;
  lines: PurchaseOrderLine[];
  subtotal: Paise;
  discountTotal: Paise;
  freight: Paise;
  taxTotal: Paise;
  total: Paise;
  paymentTerms: string;
  status: 'draft' | 'approved' | 'issued' | 'partially_received' | 'fully_received' | 'closed' | 'cancelled';
  notes?: string;
}

export interface GoodsReceipt {
  id: UUID;
  grnNo: string;
  poId: UUID;
  poNo: string;
  supplierId: UUID;
  branchId: UUID;
  warehouseId: UUID;
  date: ISODate;
  supplierDeliveryRef: string;
  items: Array<{
    productId: UUID;
    variantId?: UUID;
    productName: string;
    orderedQty: number;
    receivedQty: number;
    acceptedQty: number;
    rejectedQty: number;
    unitCost: Paise;
    registeredDeviceRefs?: string[];
  }>;
  status: 'completed' | 'partial' | 'discrepancy';
  notes?: string;
}

export interface PurchaseInvoice {
  id: UUID;
  invNo: string;
  supplierInvRef: string;
  supplierId: UUID;
  branchId: UUID;
  grnId?: UUID;
  date: ISODate;
  dueDate: ISODate;
  subtotal: Paise;
  discount: Paise;
  additionalCosts: Paise;
  taxTotal: Paise;
  total: Paise;
  paidAmount: Paise;
  outstandingAmount: Paise;
  status: 'unpaid' | 'partial' | 'paid';
}

export interface PurchaseReturn {
  id: UUID;
  returnNo: string;
  date: ISODate;
  supplierId: UUID;
  branchId: UUID;
  purchaseInvRef: string;
  productId: UUID;
  productName: string;
  deviceRef?: string;
  qty: number;
  reason: string;
  adjustmentValue: Paise;
  resolution: 'credit' | 'refund' | 'replacement';
  status: 'pending' | 'approved' | 'dispatched' | 'closed';
}

export interface StockTransfer {
  id: UUID;
  transferNo: string;
  date: ISODate;
  expectedReceipt: ISODate;
  fromBranchId: UUID;
  fromWarehouseId: UUID;
  toBranchId: UUID;
  toWarehouseId: UUID;
  items: Array<{
    productId: UUID;
    variantId?: UUID;
    productName: string;
    qty: number;
    deviceIds?: UUID[];
    deviceRefs?: string[];
  }>;
  reason: string;
  staffName: string;
  status: 'draft' | 'awaiting_approval' | 'approved' | 'dispatched' | 'in_transit' | 'partially_received' | 'received' | 'discrepancy' | 'cancelled';
}

export interface StockAudit {
  id: UUID;
  auditNo: string;
  date: ISODate;
  branchId: UUID;
  warehouseId: UUID;
  categoryScope: string;
  expectedCount: number;
  verifiedCount: number;
  missingCount: number;
  unexpectedCount: number;
  discrepancyValue: Paise;
  status: 'in_progress' | 'pending_approval' | 'adjusted' | 'closed';
  conductedBy: string;
  notes?: string;
}

export interface DamageRecord {
  id: UUID;
  ref: string;
  date: ISODate;
  branchId: UUID;
  productId: UUID;
  productName: string;
  deviceRef?: string;
  qty: number;
  damageCategory: string;
  condition: string;
  estimatedValue: Paise;
  supplierId?: UUID;
  disposition: 'return_supplier' | 'repair' | 'refurbish' | 'clearance' | 'quarantine' | 'write_off';
  status: 'open' | 'approved' | 'resolved';
  notes?: string;
}

export interface SparePart {
  id: UUID;
  code: string;
  name: string;
  category: 'display' | 'battery' | 'charging_port' | 'speaker' | 'microphone' | 'camera' | 'button' | 'keyboard' | 'connector';
  compatibleModels: string[];
  supplierId: UUID;
  acquisitionCost: Paise;
  sellingPrice: Paise;
  availableQty: number;
  allocatedQty: number;
  reorderLevel: number;
  location: string;
  branchId: UUID;
}

export type ServiceStatus =
  | 'received'
  | 'awaiting_diagnosis'
  | 'estimate_prepared'
  | 'approved'
  | 'in_repair'
  | 'awaiting_parts'
  | 'quality_check'
  | 'ready'
  | 'delivered'
  | 'closed'
  | 'unrepairable'
  | 'cancelled';

export interface ServiceRequest {
  id: UUID;
  ticketNo: string;
  date: ISODate;
  estimatedCompletion: ISODate;
  customerId: UUID;
  customerName: string;
  branchId: UUID;
  deviceType: string;
  brand: string;
  model: string;
  deviceRef: string;
  condition: string;
  reportedProblem: string;
  accessoriesReceived: string;
  isUnderWarranty: boolean;
  warrantyId?: UUID;
  technicianId: UUID;
  status: ServiceStatus;
  diagnosis?: {
    date: ISODate;
    symptom: string;
    observedCondition: string;
    identifiedIssue: string;
    feasibility: 'repairable' | 'partial' | 'unrepairable';
    notes: string;
  };
  partsUsed: Array<{
    partId: UUID;
    partName: string;
    qty: number;
    unitPrice: Paise;
    unitCost: Paise;
    consumed: boolean;
  }>;
  laborCharge: Paise;
  otherCharge: Paise;
  discount: Paise;
  taxAmount: Paise;
  warrantyCoverageAmount: Paise;
  totalEstimate: Paise;
  paidAmount: Paise;
  qualityChecklist?: {
    issueReviewed: boolean;
    functionChecked: boolean;
    partRecorded: boolean;
    conditionReviewed: boolean;
    accessoriesReturned: boolean;
    notesCompleted: boolean;
  };
  notes?: string;
}

export interface WarrantyRecord {
  id: UUID;
  warrantyNo: string;
  customerId: UUID;
  invoiceId?: UUID;
  invoiceNo?: string;
  productId: UUID;
  productName: string;
  brandName: string;
  model: string;
  deviceId?: UUID;
  deviceRef: string;
  branchId: UUID;
  providerType: 'manufacturer' | 'showroom' | 'refurbished' | 'service';
  startDate: ISODate;
  expiryDate: ISODate;
  coverageNotes: string;
  status: 'active' | 'expired' | 'claim_open' | 'claim_resolved' | 'cancelled';
}

export interface WarrantyClaim {
  id: UUID;
  claimNo: string;
  date: ISODate;
  warrantyId: UUID;
  warrantyNo: string;
  customerId: UUID;
  branchId: UUID;
  productName: string;
  deviceRef: string;
  reportedFault: string;
  inspectionNotes?: string;
  eligibility: 'eligible' | 'conditional' | 'ineligible';
  resolution: 'repair' | 'replacement' | 'refund';
  replacementDeviceRef?: string;
  serviceTicketNo?: string;
  assignedStaffId: UUID;
  status: 'registered' | 'eligibility_review' | 'inspection' | 'approved' | 'rejected' | 'resolved';
}

export interface SupplierRMA {
  id: UUID;
  rmaNo: string;
  date: ISODate;
  expectedResponse: ISODate;
  supplierId: UUID;
  branchId: UUID;
  purchaseInvRef: string;
  productId: UUID;
  productName: string;
  deviceRef: string;
  defectDescription: string;
  requestedResolution: 'replacement' | 'credit' | 'repair';
  dispatchRef?: string;
  status: 'draft' | 'awaiting_approval' | 'approved' | 'dispatched' | 'awaiting_response' | 'replacement_received' | 'credit_received' | 'repaired_received' | 'rejected' | 'closed';
  notes?: string;
}

export interface Expense {
  id: UUID;
  expenseNo: string;
  date: ISODate;
  branchId: UUID;
  category:
    | 'rent'
    | 'electricity'
    | 'salaries'
    | 'internet'
    | 'advertising'
    | 'transport'
    | 'maintenance'
    | 'service_center'
    | 'packaging'
    | 'office'
    | 'equipment';
  description: string;
  amount: Paise;
  method: PaymentMethod;
  payee: string;
  reference?: string;
  status: 'approved' | 'pending' | 'rejected';
  notes?: string;
}

export interface CashCounterSession {
  id: UUID;
  sessionNo: string;
  branchId: UUID;
  cashierName: string;
  counterRef: string;
  date: ISODate;
  openingCash: Paise;
  cashSales: Paise;
  cashAdvances: Paise;
  otherCashIn: Paise;
  cashRefunds: Paise;
  cashSupplierPayments: Paise;
  cashExpenses: Paise;
  expectedClosing: Paise;
  countedCash?: Paise;
  variance?: Paise;
  status: 'open' | 'closed';
  notes?: string;
}

export interface NotificationItem {
  id: UUID;
  type: 'stock' | 'reorder' | 'ageing' | 'reservation' | 'purchase' | 'payment' | 'repair' | 'warranty' | 'rma' | 'approval' | 'cash' | 'audit';
  priority: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  message: string;
  link: string;
  createdAt: ISODate;
  isRead: boolean;
  isDismissed: boolean;
}

export interface ActivityLog {
  id: UUID;
  timestamp: ISODate;
  staffName: string;
  role: RoleId;
  entityType: string;
  entityRef: string;
  action: string;
  summary: string;
  previousValue?: string;
  newValue?: string;
}

export interface AppSettings {
  id: 'default';
  businessName: string;
  tagline: string;
  registrationLabel: string;
  phone: string;
  email: string;
  website: string;
  currency: string;
  defaultTaxRate: number;
  maxSalesDiscountPercent: number;
  managerDiscountPercent: number;
  reservationExpiryHours: number;
  ageingThresholdDays: number;
  forecastHistoryDays: number;
  forecastHorizonDays: number;
  movingAverageWindow: number;
  safetyStockDays: number;
  loyaltyPointsPer1000: number;
  exchangeMarginPercent: number;
  defaultLaborRate: Paise;
  invoicePrefix: string;
  quotePrefix: string;
  dateFormat: string;
  tableDensity: 'compact' | 'comfortable';
  theme: 'light' | 'dark' | 'system';
  updatedAt: ISODate;
}

export interface IntelligenceInsightFeedback {
  insightId: string;
  status: 'reviewed' | 'dismissed';
  updatedAt: ISODate;
}

export interface AssistantMessage {
  id: UUID;
  timestamp: ISODate;
  role: 'user' | 'assistant';
  content: string;
  reportLink?: string;
  reportLabel?: string;
  periodLabel?: string;
  dataRows?: Array<Record<string, string | number>>;
  columns?: string[];
  followUps?: string[];
}
