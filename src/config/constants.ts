import type { PermissionKey, RoleId } from '@/types';

export const BRANDING = {
  fullName: 'LEO AI-Powered Electronics & Mobile Shop Management System',
  shortName: 'LEO Smart Retail',
  tagline: 'Smarter Retail. Connected Inventory. Intelligent Growth.',
  companyName: 'Legendary One',
  companyTagline: 'Where Innovation Meets Excellence',
  companyUrl: 'https://www.legendaryone.in/',
  localLogo: '/logo.png',
  fallbackLogo: 'https://www.legendaryone.in/logo.png',
  intelligenceLabel: 'Local Intelligence — Demo',
  invoiceDisclaimer: 'DEMONSTRATION — NOT A VALID TAX INVOICE',
};

export interface RoleDefinition {
  id: RoleId;
  label: string;
  description: string;
  permissions: PermissionKey[];
}

export const ROLES: Record<RoleId, RoleDefinition> = {
  owner: {
    id: 'owner',
    label: 'Business Owner',
    description: 'Full access to revenue, profitability, approvals, branches, and intelligence.',
    permissions: [
      'view_cost', 'create_sale', 'finalize_invoice', 'approve_discount', 'register_device',
      'adjust_stock', 'manage_purchasing', 'approve_exchange', 'manage_repair', 'manage_warranty',
      'view_finance', 'view_intelligence', 'manage_settings', 'backup_restore',
    ],
  },
  manager: {
    id: 'manager',
    label: 'Showroom Manager',
    description: 'Daily operations, sales monitoring, exchanges, and inventory supervision.',
    permissions: [
      'view_cost', 'create_sale', 'finalize_invoice', 'approve_discount', 'register_device',
      'adjust_stock', 'manage_purchasing', 'approve_exchange', 'manage_repair', 'manage_warranty',
      'view_finance', 'view_intelligence',
    ],
  },
  sales: {
    id: 'sales',
    label: 'Sales Executive',
    description: 'Product comparison, recommendations, enquiries, quotations, and orders.',
    permissions: ['create_sale', 'view_intelligence'],
  },
  billing: {
    id: 'billing',
    label: 'Billing Executive',
    description: 'Smart POS billing, device selection, payment recording, and returns.',
    permissions: ['create_sale', 'finalize_invoice', 'view_finance'],
  },
  inventory: {
    id: 'inventory',
    label: 'Inventory Manager',
    description: 'IMEI/Serial registry, transfers, audits, damaged and refurbished stock.',
    permissions: ['view_cost', 'register_device', 'adjust_stock', 'view_intelligence'],
  },
  purchase: {
    id: 'purchase',
    label: 'Purchase Manager',
    description: 'Suppliers, requisitions, purchase orders, goods receipt, and procurement AI.',
    permissions: ['view_cost', 'manage_purchasing', 'register_device', 'view_intelligence'],
  },
  technician: {
    id: 'technician',
    label: 'Service Technician',
    description: 'Repair tickets, diagnosis, spare parts consumption, and warranty checks.',
    permissions: ['manage_repair', 'manage_warranty'],
  },
  accountant: {
    id: 'accountant',
    label: 'Accountant',
    description: 'Cash counter, daybook, expenses, receivables, payables, and reports.',
    permissions: ['view_cost', 'view_finance', 'view_intelligence'],
  },
  admin: {
    id: 'admin',
    label: 'System Administrator',
    description: 'Full demonstration control including settings, roles, and backup/restore.',
    permissions: [
      'view_cost', 'create_sale', 'finalize_invoice', 'approve_discount', 'register_device',
      'adjust_stock', 'manage_purchasing', 'approve_exchange', 'manage_repair', 'manage_warranty',
      'view_finance', 'view_intelligence', 'manage_settings', 'backup_restore',
    ],
  },
};

export const STATUS_BADGE_MAP: Record<string, { label: string; className: string }> = {
  available: { label: 'Available', className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25' },
  active: { label: 'Active', className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25' },
  paid: { label: 'Paid', className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25' },
  completed: { label: 'Completed', className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25' },
  approved: { label: 'Approved', className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25' },
  resolved: { label: 'Resolved', className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25' },
  received: { label: 'Received', className: 'bg-blue-500/12 text-blue-700 dark:text-blue-400 border-blue-500/25' },
  delivered: { label: 'Delivered', className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25' },
  ready: { label: 'Ready', className: 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-400 border-cyan-500/25' },
  sold: { label: 'Sold', className: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25' },
  reserved: { label: 'Reserved', className: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25' },
  allocated: { label: 'Allocated', className: 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25' },
  in_transit: { label: 'In Transit', className: 'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/25' },
  dispatched: { label: 'Dispatched', className: 'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/25' },
  under_repair: { label: 'Under Repair', className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' },
  in_repair: { label: 'In Repair', className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' },
  awaiting_parts: { label: 'Awaiting Parts', className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' },
  awaiting_diagnosis: { label: 'Awaiting Diagnosis', className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' },
  under_inspection: { label: 'Under Inspection', className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' },
  partial: { label: 'Partial', className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' },
  partially_received: { label: 'Partial Receipt', className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' },
  pending: { label: 'Pending', className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' },
  pending_approval: { label: 'Pending Approval', className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' },
  refurbished: { label: 'Refurbished', className: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25' },
  damaged: { label: 'Damaged', className: 'bg-rose-500/12 text-rose-700 dark:text-rose-400 border-rose-500/25' },
  unpaid: { label: 'Unpaid', className: 'bg-rose-500/12 text-rose-700 dark:text-rose-400 border-rose-500/25' },
  rejected: { label: 'Rejected', className: 'bg-rose-500/12 text-rose-700 dark:text-rose-400 border-rose-500/25' },
  cancelled: { label: 'Cancelled', className: 'bg-slate-500/12 text-slate-600 dark:text-slate-400 border-slate-500/25' },
  void: { label: 'Void', className: 'bg-slate-500/12 text-slate-600 dark:text-slate-400 border-slate-500/25' },
  expired: { label: 'Expired', className: 'bg-slate-500/12 text-slate-600 dark:text-slate-400 border-slate-500/25' },
  supplier_rma: { label: 'Supplier RMA', className: 'bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/25' },
  quarantined: { label: 'Quarantined', className: 'bg-rose-500/12 text-rose-700 dark:text-rose-400 border-rose-500/25' },
  customer_return: { label: 'Returned', className: 'bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/25' },
  draft: { label: 'Draft', className: 'bg-slate-500/12 text-slate-600 dark:text-slate-400 border-slate-500/25' },
  closed: { label: 'Closed', className: 'bg-slate-500/12 text-slate-600 dark:text-slate-400 border-slate-500/25' },
  open: { label: 'Open', className: 'bg-blue-500/12 text-blue-700 dark:text-blue-400 border-blue-500/25' },
  claim_open: { label: 'Claim Open', className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' },
  claim_resolved: { label: 'Claim Resolved', className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25' },
  credit_available: { label: 'Credit Available', className: 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-400 border-cyan-500/25' },
  quality_check: { label: 'Quality Check', className: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25' },
  estimate_prepared: { label: 'Estimate Ready', className: 'bg-blue-500/12 text-blue-700 dark:text-blue-400 border-blue-500/25' },
  fully_received: { label: 'Fully Received', className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border-emerald-500/25' },
  issued: { label: 'Issued Locally', className: 'bg-blue-500/12 text-blue-700 dark:text-blue-400 border-blue-500/25' },
  critical: { label: 'Critical', className: 'bg-rose-500/12 text-rose-700 dark:text-rose-400 border-rose-500/25' },
  high: { label: 'High', className: 'bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/25' },
  medium: { label: 'Medium', className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25' },
  low: { label: 'Low', className: 'bg-slate-500/12 text-slate-600 dark:text-slate-400 border-slate-500/25' },
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  debit_card: 'Debit Card',
  credit_card: 'Credit Card',
  bank_transfer: 'Bank Transfer',
  cheque: 'Cheque',
};

export const EXPENSE_CATEGORY_LABELS: Record<string, string> = {
  rent: 'Showroom Rent',
  electricity: 'Electricity',
  salaries: 'Staff Salaries',
  internet: 'Internet Expenses',
  advertising: 'Advertising',
  transport: 'Transportation',
  maintenance: 'Store Maintenance',
  service_center: 'Service Centre Expenses',
  packaging: 'Packaging',
  office: 'Office Expenses',
  equipment: 'Equipment Maintenance',
};

export interface NavItem {
  label: string;
  path: string;
  icon: string;
  permission?: PermissionKey;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    title: 'SMART OVERVIEW',
    items: [
      { label: 'Dashboard', path: '/', icon: 'LayoutDashboard' },
      { label: 'LEO Retail Intelligence', path: '/intelligence', icon: 'Sparkles', permission: 'view_intelligence' },
      { label: 'AI Business Assistant', path: '/assistant', icon: 'Bot', permission: 'view_intelligence' },
      { label: 'Notifications', path: '/notifications', icon: 'Bell' },
    ],
  },
  {
    title: 'SALES & SHOWROOM',
    items: [
      { label: 'Product Catalogue', path: '/catalogue', icon: 'LayoutGrid' },
      { label: 'Smart POS', path: '/pos', icon: 'ShoppingCart', permission: 'create_sale' },
      { label: 'Product Comparison', path: '/comparison', icon: 'Scale' },
      { label: 'Customer Enquiries', path: '/enquiries', icon: 'MessageSquarePlus' },
      { label: 'Quotations', path: '/quotations', icon: 'FileText' },
      { label: 'Sales Orders', path: '/sales-orders', icon: 'ClipboardList' },
      { label: 'Sales Invoices', path: '/invoices', icon: 'Receipt' },
      { label: 'Sales Returns', path: '/sales-returns', icon: 'RotateCcw' },
      { label: 'Product Bundles', path: '/bundles', icon: 'PackagePlus' },
      { label: 'Payment Receipts', path: '/payments', icon: 'CreditCard' },
    ],
  },
  {
    title: 'INVENTORY',
    items: [
      { label: 'Electronics Products', path: '/products', icon: 'Smartphone' },
      { label: 'Brands & Categories', path: '/brands-categories', icon: 'Tags' },
      { label: 'Product Variants', path: '/variants', icon: 'Layers' },
      { label: 'IMEI & Serial Registry', path: '/devices', icon: 'ScanBarcode' },
      { label: 'Barcode Management', path: '/barcodes', icon: 'Barcode' },
      { label: 'Warehouse Inventory', path: '/warehouses', icon: 'Warehouse' },
      { label: 'Stock Movements', path: '/stock-movements', icon: 'ArrowLeftRight' },
      { label: 'Stock Transfers', path: '/stock-transfers', icon: 'Truck' },
      { label: 'Stock Audits', path: '/stock-audits', icon: 'ClipboardCheck' },
      { label: 'Damaged Stock', path: '/damaged-stock', icon: 'AlertTriangle' },
      { label: 'Refurbished Stock', path: '/refurbished-stock', icon: 'RefreshCw' },
      { label: 'Reorder Recommendations', path: '/reorder', icon: 'TrendingUp', permission: 'view_intelligence' },
    ],
  },
  {
    title: 'PURCHASES',
    items: [
      { label: 'Suppliers', path: '/suppliers', icon: 'Building2' },
      { label: 'Purchase Requisitions', path: '/purchase-requisitions', icon: 'FilePlus2' },
      { label: 'Purchase Orders', path: '/purchase-orders', icon: 'ShoppingBag' },
      { label: 'Goods Receipt', path: '/goods-receipts', icon: 'PackageCheck' },
      { label: 'Purchase Invoices', path: '/purchase-invoices', icon: 'FileSpreadsheet' },
      { label: 'Purchase Returns', path: '/purchase-returns', icon: 'Undo2' },
      { label: 'Supplier Payments', path: '/supplier-payments', icon: 'Wallet' },
    ],
  },
  {
    title: 'CUSTOMER MANAGEMENT',
    items: [
      { label: 'Customers', path: '/customers', icon: 'Users' },
      { label: 'Customer Ledger', path: '/customer-ledger', icon: 'BookOpen' },
      { label: 'Product Reservations', path: '/reservations', icon: 'BookmarkCheck' },
      { label: 'Advance Payments', path: '/advances', icon: 'PiggyBank' },
      { label: 'Device Exchange', path: '/exchange', icon: 'Repeat' },
      { label: 'Loyalty Programme', path: '/loyalty', icon: 'Award' },
      { label: 'Discount Approvals', path: '/discount-approvals', icon: 'BadgePercent' },
    ],
  },
  {
    title: 'SERVICE & WARRANTY',
    items: [
      { label: 'Service Requests', path: '/service-requests', icon: 'Wrench' },
      { label: 'Technicians', path: '/technicians', icon: 'UserCog' },
      { label: 'Spare Parts', path: '/spare-parts', icon: 'Cpu' },
      { label: 'Warranty Registry', path: '/warranties', icon: 'ShieldCheck' },
      { label: 'Warranty Claims', path: '/warranty-claims', icon: 'ShieldAlert' },
      { label: 'Supplier RMA', path: '/supplier-rma', icon: 'PackageX' },
    ],
  },
  {
    title: 'FINANCE',
    items: [
      { label: 'Cash Counter', path: '/cash-counter', icon: 'Banknote', permission: 'view_finance' },
      { label: 'Daily Daybook', path: '/daybook', icon: 'CalendarClock', permission: 'view_finance' },
      { label: 'Expenses', path: '/expenses', icon: 'WalletCards', permission: 'view_finance' },
      { label: 'Customer Receivables', path: '/receivables', icon: 'ArrowDownLeft', permission: 'view_finance' },
      { label: 'Supplier Payables', path: '/payables', icon: 'ArrowUpRight', permission: 'view_finance' },
      { label: 'Financial Summary', path: '/finance', icon: 'PieChart', permission: 'view_finance' },
    ],
  },
  {
    title: 'BUSINESS INTELLIGENCE',
    items: [
      { label: 'Sales Analytics', path: '/analytics/sales', icon: 'LineChart', permission: 'view_intelligence' },
      { label: 'Demand Forecast', path: '/analytics/forecast', icon: 'Activity', permission: 'view_intelligence' },
      { label: 'Product Recommendations', path: '/analytics/recommendations', icon: 'Compass', permission: 'view_intelligence' },
      { label: 'Inventory & Ageing', path: '/analytics/inventory', icon: 'BarChart3', permission: 'view_intelligence' },
      { label: 'Product Profitability', path: '/analytics/profitability', icon: 'TrendingUp', permission: 'view_intelligence' },
      { label: 'Accessory Attachment', path: '/analytics/attachment', icon: 'Link2', permission: 'view_intelligence' },
      { label: 'Business Reports', path: '/reports', icon: 'FileBarChart' },
    ],
  },
  {
    title: 'ADMINISTRATION',
    items: [
      { label: 'Branch Management', path: '/branches', icon: 'Store' },
      { label: 'Staff & Roles', path: '/staff', icon: 'UserCheck' },
      { label: 'Settings', path: '/settings', icon: 'Settings', permission: 'manage_settings' },
      { label: 'Activity History', path: '/activity-history', icon: 'History' },
      { label: 'Data Import & Export', path: '/import-export', icon: 'ArrowUpDown' },
      { label: 'Backup & Restore', path: '/backup-restore', icon: 'DatabaseBackup', permission: 'backup_restore' },
    ],
  },
];
