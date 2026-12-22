import { subDays, addDays } from 'date-fns';
import { db } from './db';
import type {
  ActivityLog,
  AppSettings,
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
  InventoryLot,
  LoyaltyTransaction,
  NotificationItem,
  PaymentMethod,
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
  SalesLineItem,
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
import { generateProductThumbnail, toPaise } from '@/utils/format';

// Deterministic pseudo-random generator (Mulberry32) so seed data is reproducible
function createRng(seed = 20261222) {
  let t = seed;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function makeFakeImei(idx: number): string {
  // Clearly fictional demonstration identifier starting with 00999 (non-assigned test range)
  return `00999000${String(idx).padStart(7, '0')}`;
}

export async function ensureSeeded(): Promise<void> {
  const existing = await db.branches.count();
  if (existing > 0) return;
  await seedDatabase();
}

export async function resetAndSeedDatabase(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      await table.clear();
    }
  });
  await seedDatabase();
}

export async function seedDatabase(): Promise<void> {
  const rng = createRng(42069);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rng() * arr.length)];
  const now = new Date();
  const isoDaysAgo = (d: number) => subDays(now, d).toISOString();
  const isoDaysAhead = (d: number) => addDays(now, d).toISOString();

  // 1. Settings
  const settings: AppSettings = {
    id: 'default',
    businessName: 'LEO Smart Retail',
    tagline: 'Smarter Retail. Connected Inventory. Intelligent Growth.',
    registrationLabel: 'DEMO-REG-TN-2026',
    phone: '+91 90000 00100 (Demo)',
    email: 'demo@leosmartretail.example',
    website: 'https://www.legendaryone.in/',
    currency: 'INR',
    defaultTaxRate: 18,
    maxSalesDiscountPercent: 5,
    managerDiscountPercent: 12,
    reservationExpiryHours: 72,
    ageingThresholdDays: 90,
    forecastHistoryDays: 90,
    forecastHorizonDays: 30,
    movingAverageWindow: 30,
    safetyStockDays: 7,
    loyaltyPointsPer1000: 10,
    exchangeMarginPercent: 12,
    defaultLaborRate: toPaise(450),
    invoicePrefix: 'LEO-INV',
    quotePrefix: 'LEO-QT',
    dateFormat: 'dd MMM yyyy',
    tableDensity: 'compact',
    theme: 'light',
    updatedAt: now.toISOString(),
  };

  // 2. Branches (3)
  const branches: Branch[] = [
    {
      id: 'br-erode',
      code: 'ERD',
      name: 'LEO Smart Retail — Erode Main Showroom',
      shortName: 'Erode Main',
      city: 'Erode',
      address: '104 Brough Road, Near Clock Tower, Erode, TN (Demo)',
      managerName: 'Kavitha Rajan',
      phone: '+91 90000 00101',
      email: 'erode@leosmartretail.example',
      businessHours: '09:30 AM – 09:00 PM',
      invoicePrefix: 'ERD',
      hasServiceCenter: true,
      isActive: true,
    },
    {
      id: 'br-salem',
      code: 'SLM',
      name: 'LEO Smart Retail — Salem Electronics Centre',
      shortName: 'Salem Centre',
      city: 'Salem',
      address: '42 Omalur Main Road, Five Roads, Salem, TN (Demo)',
      managerName: 'Suresh Babu',
      phone: '+91 90000 00102',
      email: 'salem@leosmartretail.example',
      businessHours: '10:00 AM – 09:00 PM',
      invoicePrefix: 'SLM',
      hasServiceCenter: true,
      isActive: true,
    },
    {
      id: 'br-cbe',
      code: 'CBE',
      name: 'LEO Smart Retail — Coimbatore Mobile Studio',
      shortName: 'Coimbatore Studio',
      city: 'Coimbatore',
      address: '188 Cross Cut Road, Gandhipuram, Coimbatore, TN (Demo)',
      managerName: 'Nithya Shree',
      phone: '+91 90000 00103',
      email: 'cbe@leosmartretail.example',
      businessHours: '10:00 AM – 09:30 PM',
      invoicePrefix: 'CBE',
      hasServiceCenter: false,
      isActive: true,
    },
  ];

  // 3. Warehouses (4)
  const warehouses: Warehouse[] = [
    { id: 'wh-erode-main', code: 'WH-ERD', name: 'Erode Main Electronics Warehouse', branchId: 'br-erode', type: 'main', address: 'Erode Main Rear Annex (Demo)', isActive: true },
    { id: 'wh-salem-stock', code: 'WH-SLM', name: 'Salem Showroom Stockroom', branchId: 'br-salem', type: 'showroom', address: 'Salem Mezzanine Floor (Demo)', isActive: true },
    { id: 'wh-cbe-dist', code: 'WH-CBE', name: 'Coimbatore Distribution Store', branchId: 'br-cbe', type: 'distribution', address: 'Coimbatore Level 2 (Demo)', isActive: true },
    { id: 'wh-service-parts', code: 'WH-SRV', name: 'Central Service Spare Parts Store', branchId: 'br-erode', type: 'service_parts', address: 'Erode Service Wing (Demo)', isActive: true },
  ];

  // 4. Staff (18)
  const staff: Staff[] = [
    { id: 'st-1', employeeId: 'EMP-001', name: 'Arjun Sundaram', roleId: 'owner', designation: 'Managing Director', branchId: 'br-erode', phone: '+91 90000 10001', email: 'arjun@demo.local', isActive: true },
    { id: 'st-2', employeeId: 'EMP-002', name: 'Kavitha Rajan', roleId: 'manager', designation: 'Showroom Manager', branchId: 'br-erode', phone: '+91 90000 10002', email: 'kavitha@demo.local', isActive: true },
    { id: 'st-3', employeeId: 'EMP-003', name: 'Suresh Babu', roleId: 'manager', designation: 'Branch Manager', branchId: 'br-salem', phone: '+91 90000 10003', email: 'suresh@demo.local', isActive: true },
    { id: 'st-4', employeeId: 'EMP-004', name: 'Nithya Shree', roleId: 'manager', designation: 'Branch Manager', branchId: 'br-cbe', phone: '+91 90000 10004', email: 'nithya@demo.local', isActive: true },
    { id: 'st-5', employeeId: 'EMP-005', name: 'Prakash Narayanan', roleId: 'sales', designation: 'Senior Sales Executive', branchId: 'br-erode', phone: '+91 90000 10005', email: 'prakash@demo.local', isActive: true },
    { id: 'st-6', employeeId: 'EMP-006', name: 'Ananya Krishnan', roleId: 'sales', designation: 'Sales Executive', branchId: 'br-erode', phone: '+91 90000 10006', email: 'ananya@demo.local', isActive: true },
    { id: 'st-7', employeeId: 'EMP-007', name: 'Deepak Raj', roleId: 'sales', designation: 'Sales Executive', branchId: 'br-salem', phone: '+91 90000 10007', email: 'deepak@demo.local', isActive: true },
    { id: 'st-8', employeeId: 'EMP-008', name: 'Harini Moorthy', roleId: 'sales', designation: 'Sales Executive', branchId: 'br-cbe', phone: '+91 90000 10008', email: 'harini@demo.local', isActive: true },
    { id: 'st-9', employeeId: 'EMP-009', name: 'Divya Bharathi', roleId: 'billing', designation: 'Lead Billing Executive', branchId: 'br-erode', counter: 'POS-01', phone: '+91 90000 10009', email: 'divya@demo.local', isActive: true },
    { id: 'st-10', employeeId: 'EMP-010', name: 'Manoj Kumar', roleId: 'billing', designation: 'Billing Executive', branchId: 'br-salem', counter: 'POS-02', phone: '+91 90000 10010', email: 'manoj@demo.local', isActive: true },
    { id: 'st-11', employeeId: 'EMP-011', name: 'Senthil Kumar', roleId: 'inventory', designation: 'Inventory Manager', branchId: 'br-erode', phone: '+91 90000 10011', email: 'senthil@demo.local', isActive: true },
    { id: 'st-12', employeeId: 'EMP-012', name: 'Mohan Dass', roleId: 'purchase', designation: 'Purchase Manager', branchId: 'br-erode', phone: '+91 90000 10012', email: 'mohan@demo.local', isActive: true },
    { id: 'st-13', employeeId: 'EMP-013', name: 'Vigneshwaran T', roleId: 'technician', designation: 'Senior Mobile Technician', branchId: 'br-erode', specialization: 'Displays & Logic Assessment', activeAssignments: 4, completedRepairs: 68, reworkCount: 2, phone: '+91 90000 10013', email: 'vignesh@demo.local', isActive: true },
    { id: 'st-14', employeeId: 'EMP-014', name: 'Aravindhan S', roleId: 'technician', designation: 'Hardware Technician', branchId: 'br-erode', specialization: 'Battery & Charging Ports', activeAssignments: 3, completedRepairs: 52, reworkCount: 1, phone: '+91 90000 10014', email: 'aravind@demo.local', isActive: true },
    { id: 'st-15', employeeId: 'EMP-015', name: 'Gokul Nath', roleId: 'technician', designation: 'Service Technician', branchId: 'br-salem', specialization: 'Smartphones & Audio', activeAssignments: 3, completedRepairs: 41, reworkCount: 2, phone: '+91 90000 10015', email: 'gokul@demo.local', isActive: true },
    { id: 'st-16', employeeId: 'EMP-016', name: 'Saravanan P', roleId: 'technician', designation: 'Laptop Technician', branchId: 'br-erode', specialization: 'Laptops & Peripherals', activeAssignments: 2, completedRepairs: 29, reworkCount: 0, phone: '+91 90000 10016', email: 'saravanan@demo.local', isActive: true },
    { id: 'st-17', employeeId: 'EMP-017', name: 'Lakshmi Priya', roleId: 'accountant', designation: 'Senior Accountant', branchId: 'br-erode', phone: '+91 90000 10017', email: 'lakshmi@demo.local', isActive: true },
    { id: 'st-18', employeeId: 'EMP-018', name: 'Karthik Vel', roleId: 'admin', designation: 'System Administrator', branchId: 'br-erode', phone: '+91 90000 10018', email: 'karthik@demo.local', isActive: true },
  ];

  // 5. Brands (18)
  const brandDefs = [
    ['br-samsung', 'Samsung', 'SAM', ['Mobile Phones', 'Consumer Electronics', 'Home Appliances']],
    ['br-apple', 'Apple', 'APL', ['Mobile Phones', 'Computers & Laptops', 'Smart Devices']],
    ['br-xiaomi', 'Xiaomi', 'XIA', ['Mobile Phones', 'Mobile Accessories', 'Smart Devices']],
    ['br-oneplus', 'OnePlus', 'OPL', ['Mobile Phones', 'Mobile Accessories', 'Consumer Electronics']],
    ['br-vivo', 'Vivo', 'VIV', ['Mobile Phones']],
    ['br-oppo', 'OPPO', 'OPP', ['Mobile Phones', 'Mobile Accessories']],
    ['br-realme', 'Realme', 'RLM', ['Mobile Phones', 'Smart Devices']],
    ['br-motorola', 'Motorola', 'MOT', ['Mobile Phones']],
    ['br-nothing', 'Nothing', 'NTH', ['Mobile Phones', 'Mobile Accessories']],
    ['br-lenovo', 'Lenovo', 'LEN', ['Computers & Laptops', 'Mobile Phones']],
    ['br-hp', 'HP', 'HP', ['Computers & Laptops']],
    ['br-dell', 'Dell', 'DEL', ['Computers & Laptops']],
    ['br-asus', 'ASUS', 'ASU', ['Computers & Laptops', 'Gaming']],
    ['br-acer', 'Acer', 'ACR', ['Computers & Laptops']],
    ['br-sony', 'Sony', 'SNY', ['Consumer Electronics', 'Gaming', 'Mobile Accessories']],
    ['br-lg', 'LG', 'LG', ['Consumer Electronics', 'Home Appliances']],
    ['br-jbl', 'JBL', 'JBL', ['Consumer Electronics', 'Mobile Accessories']],
    ['br-boat', 'boAt', 'BOT', ['Mobile Accessories', 'Smart Devices']],
  ] as const;

  const brands: Brand[] = brandDefs.map(([id, name, code, cats]) => ({
    id,
    name,
    code,
    categories: [...cats],
    manufacturerInfo: `${name} consumer electronics (demonstration reference — not official affiliation)`,
    warrantyPolicy: '12 demonstration months limited showroom warranty',
    supplierIds: [],
    isActive: true,
  }));

  // 6. Categories (24)
  const catDefs: Array<[string, string, string, string, Category['defaultTracking'], number, number, Category['specTemplate']]> = [
    ['cat-android', 'Android Smartphones', 'AND', 'Mobile Phones', 'imei', 12, 18, 'smartphone'],
    ['cat-ios', 'iOS Smartphones', 'IOS', 'Mobile Phones', 'imei', 12, 18, 'smartphone'],
    ['cat-feature', 'Feature Phones', 'FTR', 'Mobile Phones', 'imei', 12, 12, 'smartphone'],
    ['cat-tablet', 'Tablets', 'TAB', 'Mobile Phones', 'serial', 12, 18, 'smartphone'],
    ['cat-charger', 'Chargers', 'CHG', 'Mobile Accessories', 'quantity', 6, 18, 'accessory'],
    ['cat-cable', 'USB Cables', 'CBL', 'Mobile Accessories', 'quantity', 6, 18, 'accessory'],
    ['cat-powerbank', 'Power Banks', 'PWB', 'Mobile Accessories', 'quantity', 12, 18, 'accessory'],
    ['cat-earbuds', 'Wireless Earbuds', 'EBD', 'Mobile Accessories', 'serial', 12, 18, 'accessory'],
    ['cat-headphones', 'Headphones', 'HDP', 'Mobile Accessories', 'serial', 12, 18, 'accessory'],
    ['cat-case', 'Mobile Cases', 'CAS', 'Mobile Accessories', 'quantity', 0, 18, 'accessory'],
    ['cat-screen', 'Screen Protectors', 'SCR', 'Mobile Accessories', 'quantity', 0, 18, 'accessory'],
    ['cat-laptop', 'Laptops', 'LAP', 'Computers & Laptops', 'serial', 12, 18, 'laptop'],
    ['cat-monitor', 'Monitors', 'MON', 'Computers & Laptops', 'serial', 24, 18, 'tv'],
    ['cat-keyboard', 'Keyboards', 'KBD', 'Computers & Laptops', 'quantity', 12, 18, 'accessory'],
    ['cat-mouse', 'Mouse Devices', 'MOU', 'Computers & Laptops', 'quantity', 12, 18, 'accessory'],
    ['cat-tv', 'Smart Televisions', 'TV', 'Consumer Electronics', 'serial', 24, 28, 'tv'],
    ['cat-soundbar', 'Soundbars', 'SBR', 'Consumer Electronics', 'serial', 12, 18, 'tv'],
    ['cat-speaker', 'Bluetooth Speakers', 'SPK', 'Consumer Electronics', 'serial', 12, 18, 'accessory'],
    ['cat-fridge', 'Refrigerators', 'FRG', 'Home Appliances', 'serial', 24, 18, 'appliance'],
    ['cat-washer', 'Washing Machines', 'WSH', 'Home Appliances', 'serial', 24, 18, 'appliance'],
    ['cat-watch', 'Smartwatches', 'SWT', 'Smart Devices', 'serial', 12, 18, 'smart_device'],
    ['cat-console', 'Gaming Consoles', 'CON', 'Gaming', 'serial', 12, 28, 'gaming'],
    ['cat-gpad', 'Controllers', 'CTR', 'Gaming', 'quantity', 6, 18, 'gaming'],
    ['cat-spare', 'Mobile Displays', 'DSP', 'Spare Parts', 'quantity', 3, 18, 'spare_part'],
  ];

  const categories: Category[] = catDefs.map(([id, name, code, parentGroup, defaultTracking, defaultWarrantyMonths, defaultTaxRate, specTemplate]) => ({
    id,
    name,
    code,
    parentGroup,
    defaultTracking,
    defaultWarrantyMonths,
    defaultTaxRate,
    defaultReorderLevel: defaultTracking === 'quantity' ? 15 : 4,
    unit: 'PCS',
    specTemplate,
    isActive: true,
  }));

  // 7. Suppliers (15)
  const supplierNames = [
    ['Apex Mobile Distributors', 'smartphone_distributor', 'Erode'],
    ['Southern Telecom Supply', 'smartphone_distributor', 'Chennai'],
    ['Kongu Electronics Wholesale', 'electronics_wholesaler', 'Coimbatore'],
    ['TechHub Accessory Partners', 'accessory_supplier', 'Bengaluru'],
    ['Metro Digital Hardware', 'hardware_supplier', 'Chennai'],
    ['Precision Spare Parts Depot', 'spare_parts', 'Coimbatore'],
    ['Deccan Appliance Logistics', 'appliance_distributor', 'Salem'],
    ['Prime Gadget Distributors', 'smartphone_distributor', 'Hyderabad'],
    ['Vanguard Audio & TV Corp', 'electronics_wholesaler', 'Bengaluru'],
    ['QuickCharge Accessories LLP', 'accessory_supplier', 'Tiruppur'],
    ['NexGen Computing Supply', 'hardware_supplier', 'Coimbatore'],
    ['CoreParts Service Supply', 'spare_parts', 'Chennai'],
    ['Kaveri Consumer Tech', 'electronics_wholesaler', 'Erode'],
    ['Apex Gaming Distribution', 'electronics_wholesaler', 'Mumbai'],
    ['SmartWear Wholesale India', 'accessory_supplier', 'Bengaluru'],
  ] as const;

  const suppliers: Supplier[] = supplierNames.map(([name, category, city], i) => ({
    id: `sup-${i + 1}`,
    code: `SUP-${String(i + 1).padStart(3, '0')}`,
    name,
    category,
    contactPerson: ['Ramesh K', 'Vijay S', 'Praveen M', 'Deepa N', 'Sathish R'][i % 5],
    phone: `+91 90000 ${20001 + i}`,
    email: `orders@sup${i + 1}.demo.local`,
    city,
    address: `${20 + i * 3} Commercial Market Road, ${city} (Demo)`,
    supportedBrands: brands.slice(i % 6, (i % 6) + 4).map((b) => b.name),
    paymentTermsDays: [15, 30, 45][i % 3],
    leadTimeDays: [3, 5, 7][i % 3],
    creditLimit: toPaise(500000 + i * 100000),
    openingBalance: 0,
    isActive: true,
  }));

  // 8. Products (36 richly detailed products covering every major category)
  interface ProdSeed {
    id: string;
    sku: string;
    name: string;
    brandId: string;
    catId: string;
    model: string;
    tracking: Product['trackingType'];
    cost: number;
    price: number;
    mrp: number;
    tax: number;
    warranty: number;
    specs: Product['specs'];
    variantOpts?: Array<{ name: string; attrs: Record<string, string>; costDelta: number; priceDelta: number }>;
  }

  const prodSeeds: ProdSeed[] = [
    // Smartphones
    {
      id: 'p-1', sku: 'LEO-MOB-0001', name: 'Demo Smart X5 5G', brandId: 'br-samsung', catId: 'cat-android', model: 'SM-X500', tracking: 'imei',
      cost: 14500, price: 17999, mrp: 20999, tax: 18, warranty: 12,
      specs: { os: 'Android 14', processor: 'Octa-Core 2.4GHz', ram: '8 GB', storage: '128 GB', displaySize: '6.5"', displayType: 'AMOLED 120Hz', battery: '5000 mAh', chargingConnector: 'USB-C', chargingPower: '45W', camera: '50MP + 8MP', connectivity: '5G, Wi-Fi 6', color: 'Midnight Black' },
      variantOpts: [
        { name: '8GB / 128GB / Midnight Black', attrs: { RAM: '8 GB', Storage: '128 GB', Color: 'Midnight Black' }, costDelta: 0, priceDelta: 0 },
        { name: '8GB / 256GB / Arctic Blue', attrs: { RAM: '8 GB', Storage: '256 GB', Color: 'Arctic Blue' }, costDelta: 2000, priceDelta: 2500 },
        { name: '12GB / 256GB / Silver', attrs: { RAM: '12 GB', Storage: '256 GB', Color: 'Silver' }, costDelta: 3500, priceDelta: 4500 },
      ],
    },
    {
      id: 'p-2', sku: 'LEO-MOB-0002', name: 'Demo Ultra Pro Max 15', brandId: 'br-apple', catId: 'cat-ios', model: 'AP-15PM', tracking: 'imei',
      cost: 92000, price: 109900, mrp: 119900, tax: 18, warranty: 12,
      specs: { os: 'iOS 18 (Demo)', processor: 'Pro Silicon A18', ram: '8 GB', storage: '256 GB', displaySize: '6.7"', displayType: 'OLED 120Hz', battery: '4685 mAh', chargingConnector: 'USB-C', chargingPower: '30W', camera: '48MP Triple', connectivity: '5G, NFC', color: 'Titanium Grey' },
      variantOpts: [
        { name: '256GB / Titanium Grey', attrs: { Storage: '256 GB', Color: 'Titanium Grey' }, costDelta: 0, priceDelta: 0 },
        { name: '512GB / Natural Silver', attrs: { Storage: '512 GB', Color: 'Natural Silver' }, costDelta: 15000, priceDelta: 18000 },
      ],
    },
    {
      id: 'p-3', sku: 'LEO-MOB-0003', name: 'Demo Note 14 Pro 5G', brandId: 'br-xiaomi', catId: 'cat-android', model: 'XM-N14P', tracking: 'imei',
      cost: 19200, price: 23999, mrp: 26999, tax: 18, warranty: 12,
      specs: { os: 'Android 14', processor: 'Snapdragon 7s', ram: '8 GB', storage: '256 GB', displaySize: '6.67"', displayType: 'AMOLED 120Hz', battery: '5100 mAh', chargingConnector: 'USB-C', chargingPower: '67W', camera: '108MP + 8MP', connectivity: '5G', color: 'Ocean Teal' },
      variantOpts: [
        { name: '8GB / 128GB / Charcoal', attrs: { RAM: '8 GB', Storage: '128 GB', Color: 'Charcoal' }, costDelta: 0, priceDelta: 0 },
        { name: '8GB / 256GB / Ocean Teal', attrs: { RAM: '8 GB', Storage: '256 GB', Color: 'Ocean Teal' }, costDelta: 1800, priceDelta: 2200 },
      ],
    },
    {
      id: 'p-4', sku: 'LEO-MOB-0004', name: 'Demo Nord Neo 5G', brandId: 'br-oneplus', catId: 'cat-android', model: 'OP-NN5', tracking: 'imei',
      cost: 22500, price: 27999, mrp: 31999, tax: 18, warranty: 12,
      specs: { os: 'Android 14', processor: 'Snapdragon 7 Gen 3', ram: '8 GB', storage: '256 GB', displaySize: '6.7"', displayType: 'Fluid AMOLED', battery: '5500 mAh', chargingConnector: 'USB-C', chargingPower: '80W', camera: '50MP OIS', connectivity: '5G, Wi-Fi 6', color: 'Mint Mist' },
      variantOpts: [
        { name: '8GB / 128GB / Onyx', attrs: { RAM: '8 GB', Storage: '128 GB', Color: 'Onyx' }, costDelta: 0, priceDelta: 0 },
        { name: '8GB / 256GB / Mint Mist', attrs: { RAM: '8 GB', Storage: '256 GB', Color: 'Mint Mist' }, costDelta: 2000, priceDelta: 2500 },
      ],
    },
    {
      id: 'p-5', sku: 'LEO-MOB-0005', name: 'Demo Vision V40 5G', brandId: 'br-vivo', catId: 'cat-android', model: 'VV-40', tracking: 'imei',
      cost: 26800, price: 32999, mrp: 36999, tax: 18, warranty: 12,
      specs: { os: 'Android 14', processor: 'Snapdragon 7 Gen 3', ram: '8 GB', storage: '256 GB', displaySize: '6.78"', displayType: 'Curved AMOLED', battery: '5500 mAh', chargingConnector: 'USB-C', chargingPower: '80W', camera: '50MP Dual Portrait', connectivity: '5G', color: 'Lotus Purple' },
    },
    {
      id: 'p-6', sku: 'LEO-MOB-0006', name: 'Demo Reno Air 12', brandId: 'br-oppo', catId: 'cat-android', model: 'OP-R12', tracking: 'imei',
      cost: 24500, price: 29999, mrp: 33999, tax: 18, warranty: 12,
      specs: { os: 'Android 14', processor: 'Dimensity 7300', ram: '8 GB', storage: '256 GB', displaySize: '6.7"', displayType: 'AMOLED 120Hz', battery: '5000 mAh', chargingConnector: 'USB-C', chargingPower: '67W', camera: '50MP + 8MP', connectivity: '5G', color: 'Astro Silver' },
    },
    {
      id: 'p-7', sku: 'LEO-MOB-0007', name: 'Demo Lite 4G Budget', brandId: 'br-realme', catId: 'cat-android', model: 'RL-L4G', tracking: 'imei',
      cost: 8400, price: 10999, mrp: 12999, tax: 18, warranty: 12,
      specs: { os: 'Android 14 Go', processor: 'Helio G88', ram: '4 GB', storage: '64 GB', displaySize: '6.5"', displayType: 'IPS LCD 90Hz', battery: '5000 mAh', chargingConnector: 'USB-C', chargingPower: '18W', camera: '50MP', connectivity: '4G Dual SIM', color: 'Sky Blue' },
    },
    {
      id: 'p-8', sku: 'LEO-MOB-0008', name: 'Demo Edge Fusion 5G', brandId: 'br-motorola', catId: 'cat-android', model: 'MT-EF5', tracking: 'imei',
      cost: 18500, price: 22999, mrp: 25999, tax: 18, warranty: 12,
      specs: { os: 'Android 14 Clean', processor: 'Snapdragon 7s Gen 2', ram: '12 GB', storage: '256 GB', displaySize: '6.67"', displayType: 'pOLED 144Hz', battery: '5000 mAh', chargingConnector: 'USB-C', chargingPower: '68W', camera: '50MP OIS', connectivity: '5G', color: 'Forest Blue' },
    },
    {
      id: 'p-9', sku: 'LEO-MOB-0009', name: 'Demo Glyph Phone 2a', brandId: 'br-nothing', catId: 'cat-android', model: 'NT-2A', tracking: 'imei',
      cost: 19900, price: 24999, mrp: 27999, tax: 18, warranty: 12,
      specs: { os: 'Android 14', processor: 'Dimensity 7200 Pro', ram: '8 GB', storage: '256 GB', displaySize: '6.7"', displayType: 'AMOLED 120Hz', battery: '5000 mAh', chargingConnector: 'USB-C', chargingPower: '45W', camera: '50MP Dual', connectivity: '5G', color: 'Milk White' },
    },
    {
      id: 'p-10', sku: 'LEO-MOB-0010', name: 'Demo Galaxy Tab S9 FE', brandId: 'br-samsung', catId: 'cat-tablet', model: 'SM-T9FE', tracking: 'serial',
      cost: 29500, price: 36999, mrp: 41999, tax: 18, warranty: 12,
      specs: { os: 'Android 14', processor: 'Exynos 1380', ram: '6 GB', storage: '128 GB', displaySize: '10.9"', displayType: 'LCD 90Hz', battery: '8000 mAh', chargingConnector: 'USB-C', color: 'Lavender' },
    },
    {
      id: 'p-11', sku: 'LEO-MOB-0011', name: 'Demo Classic Keypad 4G', brandId: 'br-motorola', catId: 'cat-feature', model: 'MT-K4G', tracking: 'imei',
      cost: 1450, price: 2199, mrp: 2499, tax: 12, warranty: 12,
      specs: { os: 'RTOS', displaySize: '2.4"', battery: '1800 mAh', chargingConnector: 'USB-C', connectivity: '4G VoLTE', color: 'Graphite' },
    },
    {
      id: 'p-12', sku: 'LEO-MOB-0012', name: 'Demo Smart A15 5G', brandId: 'br-apple', catId: 'cat-ios', model: 'AP-15', tracking: 'imei',
      cost: 57500, price: 66900, mrp: 79900, tax: 18, warranty: 12,
      specs: { os: 'iOS 18 (Demo)', processor: 'A16 Bionic', ram: '6 GB', storage: '128 GB', displaySize: '6.1"', displayType: 'OLED', battery: '3349 mAh', chargingConnector: 'USB-C', camera: '48MP Dual', connectivity: '5G', color: 'Starlight' },
    },
    // Accessories
    { id: 'p-13', sku: 'LEO-ACC-0001', name: '65W USB-C Charging Adapter', brandId: 'br-oneplus', catId: 'cat-charger', model: 'CHG-65W', tracking: 'quantity', cost: 680, price: 1299, mrp: 1999, tax: 18, warranty: 6, specs: { connectorType: 'USB-C', powerRating: '65W PD', compatibility: 'Universal USB-C Smartphones & Tablets' } },
    { id: 'p-14', sku: 'LEO-ACC-0002', name: '20W Compact Charging Adapter', brandId: 'br-apple', catId: 'cat-charger', model: 'CHG-20W', tracking: 'quantity', cost: 920, price: 1699, mrp: 1900, tax: 18, warranty: 6, specs: { connectorType: 'USB-C', powerRating: '20W PD', compatibility: 'iOS & Android USB-C Devices' } },
    { id: 'p-15', sku: 'LEO-ACC-0003', name: '10,000 mAh Power Bank', brandId: 'br-xiaomi', catId: 'cat-powerbank', model: 'PB-10K', tracking: 'quantity', cost: 720, price: 1299, mrp: 1699, tax: 18, warranty: 12, specs: { battery: '10000 mAh', powerRating: '22.5W Fast', connectorType: 'USB-C / USB-A' } },
    { id: 'p-16', sku: 'LEO-ACC-0004', name: 'USB-C Braided Charging Cable', brandId: 'br-boat', catId: 'cat-cable', model: 'CBL-15M', tracking: 'quantity', cost: 160, price: 399, mrp: 599, tax: 18, warranty: 6, specs: { cableLength: '1.5m', connectorType: 'USB-C to USB-C', powerRating: '60W', material: 'Braided Nylon' } },
    { id: 'p-17', sku: 'LEO-ACC-0005', name: 'Wireless Bluetooth Earbuds', brandId: 'br-boat', catId: 'cat-earbuds', model: 'BT-AIR141', tracking: 'serial', cost: 850, price: 1599, mrp: 2999, tax: 18, warranty: 12, specs: { battery: '42 hrs total', connectivity: 'Bluetooth 5.3', connectorType: 'USB-C' } },
    { id: 'p-18', sku: 'LEO-ACC-0006', name: 'Active Noise-Cancelling Headphones', brandId: 'br-sony', catId: 'cat-headphones', model: 'SNY-ANC7', tracking: 'serial', cost: 6400, price: 8990, mrp: 11990, tax: 18, warranty: 12, specs: { battery: '35 hrs ANC', connectivity: 'Bluetooth 5.2 + 3.5mm', color: 'Matte Black' } },
    { id: 'p-19', sku: 'LEO-ACC-0007', name: 'Smartphone Protective Case', brandId: 'br-samsung', catId: 'cat-case', model: 'CAS-PRO', tracking: 'quantity', cost: 140, price: 499, mrp: 799, tax: 18, warranty: 0, specs: { material: 'Shockproof TPU Silicone', compatibility: '6.5"–6.7" Smartphones' } },
    { id: 'p-20', sku: 'LEO-ACC-0008', name: 'Tempered Glass Screen Protector', brandId: 'br-samsung', catId: 'cat-screen', model: 'TG-9H', tracking: 'quantity', cost: 55, price: 299, mrp: 499, tax: 18, warranty: 0, specs: { material: '9H Tempered Glass', compatibility: '6.5"–6.7" Edge-to-Edge' } },
    { id: 'p-21', sku: 'LEO-ACC-0009', name: 'USB-C Multiport Hub', brandId: 'br-lenovo', catId: 'cat-cable', model: 'HUB-7IN1', tracking: 'quantity', cost: 1100, price: 1999, mrp: 2799, tax: 18, warranty: 12, specs: { connectorType: 'USB-C to HDMI/USB3/SD', compatibility: 'Laptops & Tablets' } },
    // Laptops & Computing
    { id: 'p-22', sku: 'LEO-LAP-0001', name: '15.6-Inch Business Laptop', brandId: 'br-hp', catId: 'cat-laptop', model: 'HP-PB15', tracking: 'serial', cost: 44500, price: 54990, mrp: 62990, tax: 18, warranty: 12, specs: { processor: 'Core i5 13th Gen', ram: '16 GB', storage: '512 GB SSD', displaySize: '15.6"', os: 'Windows 11 Pro', graphics: 'Integrated Iris Xe', battery: '45Wh' } },
    { id: 'p-23', sku: 'LEO-LAP-0002', name: '14-Inch Student Laptop', brandId: 'br-lenovo', catId: 'cat-laptop', model: 'LN-IP14', tracking: 'serial', cost: 31500, price: 38990, mrp: 44990, tax: 18, warranty: 12, specs: { processor: 'Ryzen 5 7520U', ram: '8 GB', storage: '512 GB SSD', displaySize: '14"', os: 'Windows 11 Home', graphics: 'Radeon 610M' } },
    { id: 'p-24', sku: 'LEO-LAP-0003', name: '15.6-Inch Creator Laptop', brandId: 'br-dell', catId: 'cat-laptop', model: 'DL-INS15', tracking: 'serial', cost: 52000, price: 63990, mrp: 71990, tax: 18, warranty: 12, specs: { processor: 'Core i7 13th Gen', ram: '16 GB', storage: '1 TB SSD', displaySize: '15.6"', os: 'Windows 11 Home', graphics: 'RTX 2050 4GB' } },
    { id: 'p-25', sku: 'LEO-LAP-0004', name: '27-Inch Computer Monitor', brandId: 'br-lg', catId: 'cat-monitor', model: 'LG-27FHD', tracking: 'serial', cost: 10800, price: 14499, mrp: 17999, tax: 18, warranty: 24, specs: { displaySize: '27"', resolution: '1920x1080 FHD', panelType: 'IPS', refreshRate: '100Hz' } },
    { id: 'p-26', sku: 'LEO-LAP-0005', name: 'Wireless Office Keyboard', brandId: 'br-dell', catId: 'cat-keyboard', model: 'DL-KB500', tracking: 'quantity', cost: 720, price: 1299, mrp: 1699, tax: 18, warranty: 12, specs: { connectivity: '2.4GHz Wireless', compatibility: 'Windows / macOS' } },
    { id: 'p-27', sku: 'LEO-LAP-0006', name: 'Ergonomic Wireless Mouse', brandId: 'br-hp', catId: 'cat-mouse', model: 'HP-MS240', tracking: 'quantity', cost: 380, price: 799, mrp: 1199, tax: 18, warranty: 12, specs: { connectivity: '2.4GHz Wireless', compatibility: 'Universal' } },
    // TV, Audio & Appliances
    { id: 'p-28', sku: 'LEO-TV-0001', name: '55-Inch 4K Smart Television', brandId: 'br-samsung', catId: 'cat-tv', model: 'SAM-55UHD', tracking: 'serial', cost: 34000, price: 42990, mrp: 54990, tax: 28, warranty: 24, specs: { displaySize: '55"', resolution: '3840x2160 4K', panelType: 'Crystal UHD LED', refreshRate: '60Hz', os: 'Smart OS' } },
    { id: 'p-29', sku: 'LEO-AUD-0001', name: 'Dolby 2.1 Soundbar System', brandId: 'br-jbl', catId: 'cat-soundbar', model: 'JBL-SB21', tracking: 'serial', cost: 9200, price: 12999, mrp: 16999, tax: 18, warranty: 12, specs: { powerRating: '220W RMS', connectivity: 'HDMI ARC / Bluetooth / Optical' } },
    { id: 'p-30', sku: 'LEO-AUD-0002', name: 'Bluetooth Portable Speaker', brandId: 'br-jbl', catId: 'cat-speaker', model: 'JBL-FL6', tracking: 'serial', cost: 5800, price: 8499, mrp: 10999, tax: 18, warranty: 12, specs: { battery: '12 hrs', connectivity: 'Bluetooth 5.1', color: 'Squad Blue' } },
    { id: 'p-31', sku: 'LEO-APP-0001', name: '260L Frost-Free Refrigerator', brandId: 'br-lg', catId: 'cat-fridge', model: 'LG-GL260', tracking: 'serial', cost: 21500, price: 27490, mrp: 32990, tax: 18, warranty: 24, specs: { color: 'Brushed Steel', powerRating: '3 Star Inverter' } },
    { id: 'p-32', sku: 'LEO-APP-0002', name: '7kg Front Load Washing Machine', brandId: 'br-lg', catId: 'cat-washer', model: 'LG-FL70', tracking: 'serial', cost: 26000, price: 32990, mrp: 39990, tax: 18, warranty: 24, specs: { color: 'Middle Black', powerRating: '5 Star Inverter' } },
    // Smart Devices & Gaming
    { id: 'p-33', sku: 'LEO-SWT-0001', name: 'Smart Fitness Watch Pro', brandId: 'br-boat', catId: 'cat-watch', model: 'BT-WAVE', tracking: 'serial', cost: 1350, price: 2499, mrp: 4999, tax: 18, warranty: 12, specs: { displaySize: '1.85" AMOLED', battery: '7 Days', connectivity: 'Bluetooth Calling' } },
    { id: 'p-34', sku: 'LEO-GAM-0001', name: 'Next-Gen Gaming Console 1TB', brandId: 'br-sony', catId: 'cat-console', model: 'SNY-GC5', tracking: 'serial', cost: 43000, price: 51990, mrp: 54990, tax: 28, warranty: 12, specs: { storage: '1 TB NVMe SSD', resolution: '4K 120Hz Output', connectivity: 'HDMI 2.1, Wi-Fi 6' } },
    { id: 'p-35', sku: 'LEO-GAM-0002', name: 'Wireless Gaming Controller', brandId: 'br-sony', catId: 'cat-gpad', model: 'SNY-DS5', tracking: 'quantity', cost: 3900, price: 5490, mrp: 5990, tax: 18, warranty: 6, specs: { connectivity: 'Bluetooth / USB-C', compatibility: 'Console & PC' } },
    { id: 'p-36', sku: 'LEO-GAM-0003', name: 'Gaming Mechanical Keyboard', brandId: 'br-asus', catId: 'cat-keyboard', model: 'ASU-GK1', tracking: 'quantity', cost: 2900, price: 4499, mrp: 5999, tax: 18, warranty: 12, specs: { connectivity: 'USB-C Detachable', keyboard: 'Tactile RGB Switches' } },
  ];

  const catTemplateMap = new Map(categories.map((c) => [c.id, c.specTemplate]));

  const products: Product[] = [];
  const variants: ProductVariant[] = [];

  for (let i = 0; i < prodSeeds.length; i++) {
    const ps = prodSeeds[i];
    const tpl = catTemplateMap.get(ps.catId) || 'smartphone';
    products.push({
      id: ps.id,
      sku: ps.sku,
      barcode: `8901000${String(i + 1).padStart(6, '0')}`,
      name: ps.name,
      brandId: ps.brandId,
      model: ps.model,
      categoryId: ps.catId,
      description: `${ps.name} (${ps.model}) — illustrative demonstration specification record.`,
      releaseYear: 2025 + (i % 2),
      trackingType: ps.tracking,
      taxRatePercent: ps.tax,
      warrantyMonths: ps.warranty,
      supplierId: suppliers[i % suppliers.length].id,
      discountEligible: true,
      serviceEligible: ps.tracking !== 'quantity',
      specs: ps.specs,
      purchaseCost: toPaise(ps.cost),
      sellingPrice: toPaise(ps.price),
      mrp: toPaise(ps.mrp),
      thumbnail: generateProductThumbnail(tpl),
      isActive: true,
      createdAt: isoDaysAgo(140),
      updatedAt: isoDaysAgo(5),
    });

    if (ps.variantOpts && ps.variantOpts.length > 0) {
      ps.variantOpts.forEach((v, vi) => {
        variants.push({
          id: `${ps.id}-v${vi + 1}`,
          productId: ps.id,
          sku: `${ps.sku}-V${vi + 1}`,
          barcode: `89010${String(i + 1).padStart(3, '0')}${String(vi + 1).padStart(4, '0')}`,
          name: v.name,
          attributes: v.attrs,
          purchaseCost: toPaise(ps.cost + v.costDelta),
          sellingPrice: toPaise(ps.price + v.priceDelta),
          mrp: toPaise(ps.mrp + v.priceDelta + 1000),
          reorderLevel: 4,
          safetyStock: 2,
          warrantyMonths: ps.warranty,
          leadTimeDays: 5,
          isActive: true,
        });
      });
    } else {
      variants.push({
        id: `${ps.id}-v1`,
        productId: ps.id,
        sku: `${ps.sku}-STD`,
        barcode: `89010${String(i + 1).padStart(3, '0')}0001`,
        name: 'Standard',
        attributes: { Edition: 'Standard' },
        purchaseCost: toPaise(ps.cost),
        sellingPrice: toPaise(ps.price),
        mrp: toPaise(ps.mrp),
        reorderLevel: ps.tracking === 'quantity' ? 12 : 4,
        safetyStock: ps.tracking === 'quantity' ? 6 : 2,
        warrantyMonths: ps.warranty,
        leadTimeDays: 4,
        isActive: true,
      });
    }
  }

  // 9. Customers (40 fictional customers)
  const firstNames = ['Karthik', 'Priya', 'Arun', 'Meena', 'Vimal', 'Swathi', 'Rajesh', 'Nandhini', 'Siva', 'Aishwarya', 'Dinesh', 'Keerthi', 'Bala', 'Pavithra', 'Naveen', 'Revathi', 'Surya', 'Gayathri', 'Ashok', 'Deepika'];
  const lastNames = ['M', 'S', 'R', 'K', 'N', 'P', 'Rajan', 'Kumar', 'Subramanian', 'Murugan', 'Vel', 'Nair'];
  const cities = ['Erode', 'Salem', 'Coimbatore', 'Tiruppur', 'Namakkal', 'Karur'];
  const customers: Customer[] = Array.from({ length: 40 }, (_, i) => ({
    id: `cust-${i + 1}`,
    code: `CUST-${String(i + 1).padStart(4, '0')}`,
    name: `${firstNames[i % firstNames.length]} ${lastNames[(i * 3) % lastNames.length]}`,
    phone: `+91 98000 ${String(10001 + i)}`,
    email: `customer${i + 1}@demo.local`,
    city: cities[i % cities.length],
    address: `${12 + i} Main Street, ${cities[i % cities.length]} (Demo)`,
    type: i % 10 === 0 ? 'vip' : i % 7 === 0 ? 'corporate' : 'retail',
    preferredBrands: [brands[i % 6].name],
    preferredCategories: ['Android Smartphones', 'Mobile Accessories'],
    creditLimit: toPaise(i % 7 === 0 ? 150000 : 30000),
    loyaltyPoints: Math.floor(rng() * 800),
    isActive: true,
    createdAt: isoDaysAgo(120 - (i % 60)),
  }));

  // 10. Compatibility Rules & Bundles
  const compatibilities: ProductCompatibility[] = [
    { id: 'cmp-1', sourceCategoryId: 'cat-android', accessoryProductId: 'p-19', connectorMatch: 'Size Match', reason: 'Suggested because this protective case fits 6.5"–6.7" Android smartphones.', priority: 10 },
    { id: 'cmp-2', sourceCategoryId: 'cat-android', accessoryProductId: 'p-20', connectorMatch: 'Screen Size', reason: 'Suggested because this 9H tempered glass matches the selected smartphone display size.', priority: 9 },
    { id: 'cmp-3', sourceCategoryId: 'cat-android', accessoryProductId: 'p-13', connectorMatch: 'USB-C PD', reason: 'Suggested because this 65W adapter matches the USB-C charging connector.', priority: 8 },
    { id: 'cmp-4', sourceCategoryId: 'cat-android', accessoryProductId: 'p-16', connectorMatch: 'USB-C', reason: 'Suggested because this braided cable matches the device USB-C port.', priority: 7 },
    { id: 'cmp-5', sourceCategoryId: 'cat-android', accessoryProductId: 'p-17', connectorMatch: 'Bluetooth 5.3', reason: 'Suggested compatible wireless earbuds for everyday audio use.', priority: 6 },
    { id: 'cmp-6', sourceCategoryId: 'cat-ios', accessoryProductId: 'p-14', connectorMatch: 'USB-C PD 20W', reason: 'Suggested 20W PD adapter matches iOS USB-C fast charging specification.', priority: 10 },
    { id: 'cmp-7', sourceCategoryId: 'cat-ios', accessoryProductId: 'p-19', connectorMatch: 'Size Match', reason: 'Suggested shockproof protective case compatible with this smartphone model.', priority: 9 },
    { id: 'cmp-8', sourceCategoryId: 'cat-ios', accessoryProductId: 'p-20', connectorMatch: 'Screen Size', reason: 'Suggested tempered glass protector matching the front display dimensions.', priority: 8 },
    { id: 'cmp-9', sourceCategoryId: 'cat-laptop', accessoryProductId: 'p-27', connectorMatch: '2.4GHz Wireless', reason: 'Suggested wireless mouse compatible with Windows/macOS laptops.', priority: 10 },
    { id: 'cmp-10', sourceCategoryId: 'cat-laptop', accessoryProductId: 'p-21', connectorMatch: 'USB-C', reason: 'Suggested USB-C multiport hub expands laptop connectivity.', priority: 9 },
    { id: 'cmp-11', sourceCategoryId: 'cat-laptop', accessoryProductId: 'p-26', connectorMatch: '2.4GHz Wireless', reason: 'Suggested external wireless keyboard for desk productivity.', priority: 7 },
    { id: 'cmp-12', sourceCategoryId: 'cat-tv', accessoryProductId: 'p-29', connectorMatch: 'HDMI ARC', reason: 'Suggested Dolby 2.1 soundbar connects cleanly via HDMI ARC.', priority: 10 },
    { id: 'cmp-13', sourceCategoryId: 'cat-console', accessoryProductId: 'p-35', connectorMatch: 'Bluetooth / USB-C', reason: 'Suggested extra controller for local multiplayer gaming.', priority: 10 },
  ];

  const bundles: ProductBundle[] = [
    {
      id: 'bnd-1',
      code: 'BND-MOB-PRO',
      name: 'Smartphone Protection Pack',
      description: 'Demo Smart X5 5G paired with protective case & tempered glass.',
      components: [
        { productId: 'p-1', qty: 1 },
        { productId: 'p-19', qty: 1 },
        { productId: 'p-20', qty: 1 },
      ],
      bundlePrice: toPaise(18499),
      discountPercent: 5,
      branchIds: ['br-erode', 'br-salem', 'br-cbe'],
      effectiveFrom: isoDaysAgo(60),
      effectiveTo: isoDaysAhead(90),
      isActive: true,
    },
    {
      id: 'bnd-2',
      code: 'BND-LAP-OFF',
      name: 'Office Laptop Productivity Kit',
      description: '15.6" Business Laptop + Wireless Mouse + USB-C Multiport Hub.',
      components: [
        { productId: 'p-22', qty: 1 },
        { productId: 'p-27', qty: 1 },
        { productId: 'p-21', qty: 1 },
      ],
      bundlePrice: toPaise(56490),
      discountPercent: 6,
      branchIds: ['br-erode', 'br-salem'],
      effectiveFrom: isoDaysAgo(45),
      effectiveTo: isoDaysAhead(90),
      isActive: true,
    },
    {
      id: 'bnd-3',
      code: 'BND-TV-CIN',
      name: 'Living Room Cinema Combo',
      description: '55-Inch 4K Smart TV + Dolby 2.1 Soundbar System.',
      components: [
        { productId: 'p-28', qty: 1 },
        { productId: 'p-29', qty: 1 },
      ],
      bundlePrice: toPaise(52990),
      discountPercent: 7,
      branchIds: ['br-erode', 'br-cbe'],
      effectiveFrom: isoDaysAgo(30),
      effectiveTo: isoDaysAhead(120),
      isActive: true,
    },
  ];

  // 11. Tracked Devices (220 devices across tracked products) & Bulk Lots
  const devices: DeviceRecord[] = [];
  const stockMovements: StockMovement[] = [];
  let devCounter = 1;
  let movCounter = 1;

  for (const p of products) {
    if (p.trackingType === 'imei' || p.trackingType === 'serial') {
      const pVars = variants.filter((v) => v.productId === p.id);
      const count = p.categoryId === 'cat-android' ? 12 : p.categoryId === 'cat-ios' ? 8 : 6;
      for (let k = 0; k < count; k++) {
        const v = pVars[k % pVars.length];
        const branch = branches[k % branches.length];
        const wh = warehouses.find((w) => w.branchId === branch.id) || warehouses[0];
        const ageDays = k === 0 ? 115 + Math.floor(rng() * 80) : k === 1 ? 65 + Math.floor(rng() * 25) : 5 + Math.floor(rng() * 50);
        let status: DeviceRecord['status'] = 'available';
        if (k === count - 1 && devCounter % 11 === 0) status = 'reserved';
        else if (devCounter % 29 === 0) status = 'damaged';
        else if (devCounter % 37 === 0) status = 'refurbished';
        else if (devCounter % 43 === 0) status = 'in_transit';

        const devId = `dev-${devCounter}`;
        const imei = p.trackingType === 'imei' ? makeFakeImei(devCounter) : undefined;
        const serial = p.trackingType === 'serial' ? `SN-${p.sku.slice(-4)}-${String(devCounter).padStart(5, '0')}` : undefined;

        devices.push({
          id: devId,
          deviceCode: `DEV-${String(devCounter).padStart(5, '0')}`,
          imei1: imei,
          imei2: p.trackingType === 'imei' ? makeFakeImei(devCounter + 50000) : undefined,
          serialNumber: serial,
          productId: p.id,
          variantId: v.id,
          supplierId: p.supplierId,
          acquisitionCost: v.purchaseCost,
          branchId: branch.id,
          warehouseId: wh.id,
          receivedDate: isoDaysAgo(ageDays),
          warrantyMonths: p.warrantyMonths,
          warrantyStatus: 'not_started',
          status,
          condition: status === 'damaged' ? 'damaged' : status === 'refurbished' ? 'refurbished' : 'new',
        });

        stockMovements.push({
          id: `mov-${movCounter++}`,
          movementRef: `MOV-${String(movCounter).padStart(5, '0')}`,
          timestamp: isoDaysAgo(ageDays),
          productId: p.id,
          variantId: v.id,
          deviceId: devId,
          deviceRef: imei || serial,
          qty: 1,
          fromLocation: 'Supplier Receipt',
          toLocation: wh.name,
          type: 'opening_stock',
          referenceDoc: `OPEN-${branch.code}`,
          branchId: branch.id,
          staffName: 'Senthil Kumar',
        });
        devCounter++;
      }
    }
  }

  const inventoryLots: InventoryLot[] = [];
  let lotCounter = 1;
  for (const p of products) {
    if (p.trackingType === 'quantity') {
      const v = variants.find((x) => x.productId === p.id)!;
      for (const b of branches) {
        const wh = warehouses.find((w) => w.branchId === b.id) || warehouses[0];
        // Intentionally make a couple products low stock so AI reorder triggers realistically
        const isLow = p.id === 'p-13' || p.id === 'p-20' || p.id === 'p-16';
        const qty = isLow && b.id === 'br-erode' ? 3 : 12 + Math.floor(rng() * 35);
        inventoryLots.push({
          id: `lot-${lotCounter++}`,
          productId: p.id,
          variantId: v.id,
          branchId: b.id,
          warehouseId: wh.id,
          batchCode: `BAT-${p.sku.slice(-4)}-${b.code}`,
          physicalQty: qty,
          reservedQty: isLow ? 0 : Math.floor(rng() * 3),
          avgCost: p.purchaseCost,
          reorderLevel: v.reorderLevel,
          supplierId: p.supplierId,
          receivedDate: isoDaysAgo(10 + Math.floor(rng() * 40)),
          condition: 'new',
        });
      }
    }
  }

  // 12. 120 Days of coherent Sales Invoices (110 invoices) + Warranties + Payments
  const salesInvoices: SalesInvoice[] = [];
  const warranties: WarrantyRecord[] = [];
  const payments: PaymentRecord[] = [];
  const loyaltyTransactions: LoyaltyTransaction[] = [];
  const brandMap = new Map(brands.map((b) => [b.id, b.name]));
  const methods: PaymentMethod[] = ['upi', 'cash', 'credit_card', 'debit_card', 'bank_transfer'];
  const salesStaff = staff.filter((s) => s.roleId === 'sales' || s.roleId === 'billing');

  const primaryDevices = products.filter((p) => p.categoryId === 'cat-android' || p.categoryId === 'cat-ios' || p.categoryId === 'cat-laptop' || p.categoryId === 'cat-tv' || p.categoryId === 'cat-console');
  const accessoriesPool = products.filter((p) => p.categoryId === 'cat-case' || p.categoryId === 'cat-screen' || p.categoryId === 'cat-charger' || p.categoryId === 'cat-cable' || p.categoryId === 'cat-earbuds' || p.categoryId === 'cat-mouse');

  for (let i = 0; i < 110; i++) {
    const daysAgo = i < 4 ? 0 : Math.floor(rng() * 118); // Guarantee 4 sales today for live KPIs & assistant
    const branch = branches[i % branches.length];
    const customer = customers[Math.floor(rng() * customers.length)];
    const salesperson = salesStaff.find((s) => s.branchId === branch.id) || salesStaff[0];
    const mainProd = pick(primaryDevices);
    const mainVar = variants.find((v) => v.productId === mainProd.id)!;
    const invDate = isoDaysAgo(daysAgo);
    const invNo = `${branch.invoicePrefix}-INV-${String(1001 + i)}`;
    const invId = `inv-${i + 1}`;

    const mainDisc = rng() < 0.35 ? Math.round(mainVar.sellingPrice * 0.03) : 0;
    const mainTaxable = mainVar.sellingPrice - mainDisc;
    const mainTax = Math.round((mainTaxable * mainProd.taxRatePercent) / 100);
    const fakeRef = mainProd.trackingType === 'imei' ? makeFakeImei(9000 + i) : `SN-SOLD-${String(i + 1).padStart(5, '0')}`;

    const lines: SalesLineItem[] = [
      {
        id: `sl-${i}-1`,
        productId: mainProd.id,
        variantId: mainVar.id,
        productName: mainProd.name,
        variantName: mainVar.name,
        sku: mainVar.sku,
        brandName: brandMap.get(mainProd.brandId) || 'Generic',
        trackingType: mainProd.trackingType,
        deviceRef: fakeRef,
        qty: 1,
        unitCost: mainVar.purchaseCost,
        unitPrice: mainVar.sellingPrice,
        discountAmount: mainDisc,
        taxRatePercent: mainProd.taxRatePercent,
        taxAmount: mainTax,
        lineTotal: mainTaxable + mainTax,
        warrantyMonths: mainProd.warrantyMonths,
      },
    ];

    // Attach accessories ~55% of the time in Erode/Coimbatore, ~32% in Salem (gives realistic insight!)
    const attachChance = branch.id === 'br-salem' ? 0.32 : 0.58;
    if (rng() < attachChance) {
      const acc = pick(accessoriesPool);
      const qty = acc.trackingType === 'quantity' && rng() < 0.3 ? 2 : 1;
      const gross = acc.sellingPrice * qty;
      const tax = Math.round((gross * acc.taxRatePercent) / 100);
      lines.push({
        id: `sl-${i}-2`,
        productId: acc.id,
        productName: acc.name,
        variantName: 'Standard',
        sku: acc.sku,
        brandName: brandMap.get(acc.brandId) || 'Generic',
        trackingType: acc.trackingType,
        qty,
        unitCost: acc.purchaseCost,
        unitPrice: acc.sellingPrice,
        discountAmount: 0,
        taxRatePercent: acc.taxRatePercent,
        taxAmount: tax,
        lineTotal: gross + tax,
        warrantyMonths: acc.warrantyMonths,
      });
    }

    const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
    const discountTotal = lines.reduce((s, l) => s + l.discountAmount, 0);
    const taxTotal = lines.reduce((s, l) => s + l.taxAmount, 0);
    const total = subtotal - discountTotal + taxTotal;
    const costOfGoods = lines.reduce((s, l) => s + l.unitCost * l.qty, 0);
    const grossProfit = subtotal - discountTotal - costOfGoods;

    // 10% partial/unpaid receivables for realistic ageing
    const paidAmount = i % 13 === 0 ? Math.round(total * 0.5) : i % 19 === 0 ? 0 : total;
    const outstandingAmount = total - paidAmount;
    const paymentStatus: SalesInvoice['paymentStatus'] = outstandingAmount === 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid';

    salesInvoices.push({
      id: invId,
      invoiceNo: invNo,
      date: invDate,
      dueDate: addDays(subDays(now, daysAgo), 15).toISOString(),
      customerId: customer.id,
      branchId: branch.id,
      salespersonId: salesperson.id,
      lines,
      subtotal,
      discountTotal,
      taxTotal,
      serviceCharge: 0,
      deliveryCharge: 0,
      total,
      exchangeCreditApplied: 0,
      advanceApplied: 0,
      payableAmount: total,
      paidAmount,
      outstandingAmount,
      paymentStatus,
      costOfGoods,
      grossProfit,
      isDemo: true,
    });

    if (paidAmount > 0) {
      payments.push({
        id: `pay-s-${i + 1}`,
        receiptNo: `RCPT-${String(5001 + i)}`,
        date: invDate,
        direction: 'inbound',
        entityType: 'customer',
        entityId: customer.id,
        entityName: customer.name,
        referenceDocId: invId,
        referenceDocNo: invNo,
        method: methods[i % methods.length],
        amount: paidAmount,
        branchId: branch.id,
        staffName: salesperson.name,
      });
    }

    if (mainProd.warrantyMonths > 0) {
      warranties.push({
        id: `war-${i + 1}`,
        warrantyNo: `WAR-${String(2001 + i)}`,
        customerId: customer.id,
        invoiceId: invId,
        invoiceNo: invNo,
        productId: mainProd.id,
        productName: mainProd.name,
        brandName: brandMap.get(mainProd.brandId) || 'Generic',
        model: mainProd.model,
        deviceRef: fakeRef,
        branchId: branch.id,
        providerType: i % 5 === 0 ? 'showroom' : 'manufacturer',
        startDate: invDate,
        expiryDate: addDays(subDays(now, daysAgo), mainProd.warrantyMonths * 30).toISOString(),
        coverageNotes: `${mainProd.warrantyMonths} demonstration months limited hardware coverage.`,
        status: 'active',
      });
    }

    if (i < 30) {
      loyaltyTransactions.push({
        id: `loy-${i + 1}`,
        customerId: customer.id,
        date: invDate,
        type: 'earned',
        points: Math.max(10, Math.floor(total / 100000) * 10),
        referenceDoc: invNo,
        notes: 'Earned on finalized demonstration invoice',
      });
    }
  }

  // 13. Enquiries (20), Quotations (12), Sales Orders (12), Sales Returns (8)
  const enquiries: Enquiry[] = Array.from({ length: 20 }, (_, i) => ({
    id: `enq-${i + 1}`,
    ref: `ENQ-${String(301 + i)}`,
    customerId: customers[i % customers.length].id,
    customerName: customers[i % customers.length].name,
    phone: customers[i % customers.length].phone,
    date: isoDaysAgo(i * 2),
    categoryId: i % 3 === 0 ? 'cat-laptop' : 'cat-android',
    preferredBrandId: brands[i % 8].id,
    preferredModel: prodSeeds[i % 10].name,
    budgetMin: toPaise(15000 + (i % 4) * 5000),
    budgetMax: toPaise(25000 + (i % 4) * 10000),
    timeline: i % 2 === 0 ? 'Within 7 days' : 'This month',
    assignedStaffId: salesStaff[i % salesStaff.length].id,
    branchId: branches[i % branches.length].id,
    followUpDate: isoDaysAhead(i % 5),
    source: (['walk_in', 'phone', 'referral', 'repeat'] as const)[i % 4],
    status: (['new', 'contacted', 'suggested', 'quoted', 'negotiation', 'converted'] as const)[i % 6],
  }));

  const quotations: Quotation[] = Array.from({ length: 12 }, (_, i) => {
    const p = products[i % 10];
    const tax = Math.round((p.sellingPrice * p.taxRatePercent) / 100);
    return {
      id: `qt-${i + 1}`,
      quoteNo: `LEO-QT-${String(401 + i)}`,
      customerId: customers[i % customers.length].id,
      branchId: branches[i % branches.length].id,
      staffId: salesStaff[i % salesStaff.length].id,
      date: isoDaysAgo(i * 3),
      expiryDate: isoDaysAhead(7 + (i % 7)),
      lines: [
        {
          id: `ql-${i}`,
          productId: p.id,
          productName: p.name,
          variantName: 'Standard',
          sku: p.sku,
          brandName: brandMap.get(p.brandId) || 'Generic',
          trackingType: p.trackingType,
          qty: 1,
          unitCost: p.purchaseCost,
          unitPrice: p.sellingPrice,
          discountAmount: 0,
          taxRatePercent: p.taxRatePercent,
          taxAmount: tax,
          lineTotal: p.sellingPrice + tax,
          warrantyMonths: p.warrantyMonths,
        },
      ],
      subtotal: p.sellingPrice,
      discountTotal: 0,
      taxTotal: tax,
      serviceCharge: 0,
      total: p.sellingPrice + tax,
      status: (['draft', 'sent', 'accepted', 'converted'] as const)[i % 4],
      paymentTerms: 'Full payment on delivery',
    };
  });

  const salesOrders: SalesOrder[] = Array.from({ length: 12 }, (_, i) => {
    const p = products[(i + 2) % 12];
    const tax = Math.round((p.sellingPrice * p.taxRatePercent) / 100);
    return {
      id: `so-${i + 1}`,
      orderNo: `LEO-SO-${String(701 + i)}`,
      customerId: customers[(i + 3) % customers.length].id,
      branchId: branches[i % branches.length].id,
      staffId: salesStaff[i % salesStaff.length].id,
      date: isoDaysAgo(i * 2),
      expectedDate: isoDaysAhead(2 + (i % 4)),
      lines: [
        {
          id: `sol-${i}`,
          productId: p.id,
          productName: p.name,
          variantName: 'Standard',
          sku: p.sku,
          brandName: brandMap.get(p.brandId) || 'Generic',
          trackingType: p.trackingType,
          qty: 1,
          unitCost: p.purchaseCost,
          unitPrice: p.sellingPrice,
          discountAmount: 0,
          taxRatePercent: p.taxRatePercent,
          taxAmount: tax,
          lineTotal: p.sellingPrice + tax,
          warrantyMonths: p.warrantyMonths,
        },
      ],
      subtotal: p.sellingPrice,
      discountTotal: 0,
      taxTotal: tax,
      total: p.sellingPrice + tax,
      status: (['confirmed', 'allocated', 'ready', 'completed', 'on_hold'] as const)[i % 5],
    };
  });

  const salesReturns: SalesReturn[] = Array.from({ length: 6 }, (_, i) => {
    const inv = salesInvoices[i + 5];
    const l = inv.lines[0];
    return {
      id: `sr-${i + 1}`,
      returnNo: `SR-${String(101 + i)}`,
      date: isoDaysAgo(i * 4 + 2),
      invoiceId: inv.id,
      invoiceNo: inv.invoiceNo,
      customerId: inv.customerId,
      branchId: inv.branchId,
      productId: l.productId,
      deviceRef: l.deviceRef,
      qty: 1,
      reason: (['defective', 'incorrect_variant', 'customer_return'] as const)[i % 3],
      condition: 'Box opened — inspected at counter',
      returnValue: l.lineTotal,
      refundAmount: l.lineTotal,
      disposition: (['inspection', 'refurbish', 'supplier_rma'] as const)[i % 3],
      status: (['pending', 'approved', 'completed'] as const)[i % 3],
    };
  });

  // 14. Reservations, Advances, Discount Approvals
  const reservations: Reservation[] = Array.from({ length: 8 }, (_, i) => ({
    id: `res-${i + 1}`,
    ref: `RES-${String(201 + i)}`,
    customerId: customers[i + 4].id,
    branchId: branches[i % branches.length].id,
    productId: products[i].id,
    qty: 1,
    reservedDate: isoDaysAgo(i),
    expiryDate: isoDaysAhead(3 + (i % 3)),
    quotedPrice: products[i].sellingPrice,
    advanceAmount: toPaise(2000),
    staffId: salesStaff[i % salesStaff.length].id,
    status: i < 6 ? 'active' : 'converted',
  }));

  const advances: CustomerAdvance[] = Array.from({ length: 10 }, (_, i) => ({
    id: `adv-${i + 1}`,
    receiptNo: `ADV-${String(301 + i)}`,
    customerId: customers[i + 2].id,
    branchId: branches[i % branches.length].id,
    date: isoDaysAgo(i * 3),
    method: methods[i % 4],
    originalAmount: toPaise(5000 + i * 1000),
    allocatedAmount: i % 3 === 0 ? toPaise(2000) : 0,
    refundedAmount: 0,
    availableBalance: toPaise((i % 3 === 0 ? 3000 : 5000) + i * 1000),
  }));

  const discountApprovals: DiscountApproval[] = [
    { id: 'da-1', ref: 'DISC-001', date: isoDaysAgo(1), requestedBy: 'st-5', productName: 'Demo Ultra Pro Max 15', acquisitionCost: toPaise(92000), proposedPrice: toPaise(101000), requestedDiscountPercent: 8.1, thresholdPercent: 5, reason: 'Repeat VIP customer bundle request', status: 'pending' },
    { id: 'da-2', ref: 'DISC-002', date: isoDaysAgo(3), requestedBy: 'st-7', productName: '15.6-Inch Business Laptop', acquisitionCost: toPaise(44500), proposedPrice: toPaise(51000), requestedDiscountPercent: 7.2, thresholdPercent: 5, reason: 'Corporate bulk enquiry (3 units)', approverId: 'st-2', status: 'approved' },
    { id: 'da-3', ref: 'DISC-003', date: isoDaysAgo(6), requestedBy: 'st-6', productName: '55-Inch 4K Smart Television', acquisitionCost: toPaise(34000), proposedPrice: toPaise(36500), requestedDiscountPercent: 15.1, thresholdPercent: 12, reason: 'Showroom floor display enquiry', approverId: 'st-1', status: 'rejected' },
  ];

  // 15. Device Exchanges (12) & Refurbishments (8)
  const deviceExchanges: DeviceExchange[] = Array.from({ length: 12 }, (_, i) => {
    const base = toPaise(14000 + (i % 5) * 4000);
    const est = Math.round(base * 0.62);
    return {
      id: `exc-${i + 1}`,
      exchangeNo: `EXC-${String(101 + i)}`,
      date: isoDaysAgo(i * 4),
      customerId: customers[i].id,
      branchId: branches[i % branches.length].id,
      category: 'Smartphone',
      brand: ['Samsung', 'Apple', 'OnePlus', 'Xiaomi'][i % 4],
      model: ['Galaxy S22 (Demo)', 'iPhone 13 (Demo)', 'OnePlus 10R (Demo)', 'Redmi Note 12 (Demo)'][i % 4],
      ram: i % 2 === 0 ? '8 GB' : '6 GB',
      storage: '128 GB',
      color: ['Black', 'Blue', 'Silver'][i % 3],
      deviceRef: makeFakeImei(7000 + i),
      ageMonths: 12 + i * 2,
      bodyCondition: (['excellent', 'good', 'fair'] as const)[i % 3],
      displayCondition: (['excellent', 'good', 'good'] as const)[i % 3],
      batteryHealth: `${82 + (i % 12)}% (Observed)`,
      cameraOk: true,
      speakerMicOk: true,
      chargingOk: i % 5 !== 0,
      accessoriesIncluded: i % 2 === 0 ? 'Original Box & Cable' : 'Device Only',
      hasOriginalInvoice: i % 2 === 0,
      grade: (['A', 'B', 'C'] as const)[i % 3],
      baseValue: base,
      ageDeduction: Math.round(base * 0.16),
      conditionDeduction: Math.round(base * 0.08),
      repairDeduction: i % 5 === 0 ? Math.round(base * 0.07) : 0,
      accessoryAdjustment: i % 2 === 0 ? Math.round(base * 0.04) : 0,
      marginDeduction: Math.round(base * 0.1),
      estimatedValue: est,
      approvedValue: est,
      evaluatorName: 'Kavitha Rajan',
      status: i < 4 ? 'credit_available' : i < 8 ? 'allocated' : 'assessed',
      creditUsed: i >= 4 && i < 8,
      ownershipChecklist: {
        declarationConfirmed: true,
        identifierRecorded: true,
        conditionRecorded: true,
        backupConfirmed: true,
        accountRemovalConfirmed: true,
        dataWipeConfirmed: true,
        accessRestrictionsNoted: true,
      },
    };
  });

  const refurbishments: RefurbishmentRecord[] = Array.from({ length: 8 }, (_, i) => {
    const acq = toPaise(9500 + i * 2500);
    const spare = i % 2 === 0 ? toPaise(1800) : toPaise(600);
    const labor = toPaise(500);
    const total = acq + spare + labor;
    return {
      id: `ref-${i + 1}`,
      ref: `REFURB-${String(101 + i)}`,
      exchangeId: deviceExchanges[i].id,
      deviceRef: deviceExchanges[i].deviceRef,
      brand: deviceExchanges[i].brand,
      model: deviceExchanges[i].model,
      branchId: branches[i % branches.length].id,
      source: 'exchange',
      acquisitionCost: acq,
      sparePartCost: spare,
      laborCost: labor,
      otherCost: 0,
      totalCost: total,
      finalGrade: (['A', 'B', 'A', 'C'] as const)[i % 4],
      sellingPrice: Math.round(total * 1.24),
      warrantyMonths: 6,
      requiredRepairs: i % 2 === 0 ? 'Battery & screen glass replacement' : 'Cleaning & QC inspection',
      qualityPassed: i < 5,
      status: (['available', 'available', 'quality_check', 'under_refurbishment', 'sold'] as const)[i % 5],
      updatedAt: isoDaysAgo(i * 2),
    };
  });

  // 16. Purchasing: Requisitions, POs, GRNs, Purchase Invoices, Purchase Returns
  const purchaseRequisitions: PurchaseRequisition[] = [
    { id: 'pr-1', reqNo: 'PR-2026-001', date: isoDaysAgo(2), requiredDate: isoDaysAhead(5), productId: 'p-13', productName: '65W USB-C Charging Adapter', branchId: 'br-erode', supplierId: 'sup-4', availableStock: 3, reservedQty: 0, incomingQty: 0, suggestedQty: 25, priority: 'critical', reason: 'Fast-moving accessory below reorder threshold.', status: 'pending_approval', source: 'intelligence' },
    { id: 'pr-2', reqNo: 'PR-2026-002', date: isoDaysAgo(1), requiredDate: isoDaysAhead(6), productId: 'p-20', productName: 'Tempered Glass Screen Protector', branchId: 'br-erode', supplierId: 'sup-10', availableStock: 3, reservedQty: 0, incomingQty: 0, suggestedQty: 40, priority: 'high', reason: 'High attachment demand on smartphone sales.', status: 'approved', source: 'intelligence' },
    { id: 'pr-3', reqNo: 'PR-2026-003', date: isoDaysAgo(4), requiredDate: isoDaysAhead(10), productId: 'p-1', productName: 'Demo Smart X5 5G', branchId: 'br-salem', supplierId: 'sup-1', availableStock: 4, reservedQty: 1, incomingQty: 6, suggestedQty: 8, priority: 'medium', reason: 'Seasonal smartphone showroom replenishment.', status: 'converted', source: 'manual' },
  ];

  const purchaseOrders: PurchaseOrder[] = Array.from({ length: 14 }, (_, i) => {
    const p = products[i % 14];
    const qty = p.trackingType === 'quantity' ? 25 : 6;
    const subtotal = p.purchaseCost * qty;
    const tax = Math.round((subtotal * p.taxRatePercent) / 100);
    return {
      id: `po-${i + 1}`,
      poNo: `LEO-PO-${String(301 + i)}`,
      supplierId: suppliers[i % suppliers.length].id,
      branchId: branches[i % branches.length].id,
      warehouseId: warehouses[i % 3].id,
      date: isoDaysAgo(i * 5 + 2),
      expectedDate: isoDaysAhead(i < 5 ? 2 + i : -2),
      lines: [
        {
          productId: p.id,
          productName: p.name,
          sku: p.sku,
          orderedQty: qty,
          receivedQty: i < 5 ? 0 : qty,
          unitCost: p.purchaseCost,
          discount: 0,
          taxRatePercent: p.taxRatePercent,
          lineTotal: subtotal + tax,
        },
      ],
      subtotal,
      discountTotal: 0,
      freight: toPaise(500),
      taxTotal: tax,
      total: subtotal + tax + toPaise(500),
      paymentTerms: 'Net 30 Days',
      status: i < 3 ? 'issued' : i < 5 ? 'approved' : 'fully_received',
    };
  });

  const goodsReceipts: GoodsReceipt[] = purchaseOrders
    .filter((po) => po.status === 'fully_received')
    .map((po, i) => ({
      id: `grn-${i + 1}`,
      grnNo: `GRN-${String(401 + i)}`,
      poId: po.id,
      poNo: po.poNo,
      supplierId: po.supplierId,
      branchId: po.branchId,
      warehouseId: po.warehouseId,
      date: isoDaysAgo(i * 4 + 1),
      supplierDeliveryRef: `DC-${8801 + i}`,
      items: po.lines.map((l) => ({
        productId: l.productId,
        productName: l.productName,
        orderedQty: l.orderedQty,
        receivedQty: l.orderedQty,
        acceptedQty: l.orderedQty,
        rejectedQty: 0,
        unitCost: l.unitCost,
      })),
      status: 'completed',
    }));

  const purchaseInvoices: PurchaseInvoice[] = purchaseOrders.map((po, i) => {
    const paid = i < 4 ? 0 : i < 7 ? Math.round(po.total * 0.4) : po.total;
    return {
      id: `pinv-${i + 1}`,
      invNo: `PINV-${String(601 + i)}`,
      supplierInvRef: `SINV-${9100 + i}`,
      supplierId: po.supplierId,
      branchId: po.branchId,
      grnId: goodsReceipts[i]?.id,
      date: po.date,
      dueDate: addDays(new Date(po.date), 30).toISOString(),
      subtotal: po.subtotal,
      discount: 0,
      additionalCosts: po.freight,
      taxTotal: po.taxTotal,
      total: po.total,
      paidAmount: paid,
      outstandingAmount: po.total - paid,
      status: paid === 0 ? 'unpaid' : paid < po.total ? 'partial' : 'paid',
    };
  });

  const purchaseReturns: PurchaseReturn[] = [
    { id: 'prt-1', returnNo: 'PRET-001', date: isoDaysAgo(7), supplierId: 'sup-1', branchId: 'br-erode', purchaseInvRef: 'PINV-605', productId: 'p-1', productName: 'Demo Smart X5 5G', deviceRef: makeFakeImei(8801), qty: 1, reason: 'Dead-on-arrival display issue', adjustmentValue: toPaise(14500), resolution: 'replacement', status: 'approved' },
    { id: 'prt-2', returnNo: 'PRET-002', date: isoDaysAgo(14), supplierId: 'sup-4', branchId: 'br-salem', purchaseInvRef: 'PINV-608', productId: 'p-15', productName: '10,000 mAh Power Bank', qty: 3, reason: 'Packaging transit damage', adjustmentValue: toPaise(2160), resolution: 'credit', status: 'closed' },
  ];

  // 17. Stock Transfers, Audits, Damage Records
  const stockTransfers: StockTransfer[] = [
    { id: 'tr-1', transferNo: 'TRF-2026-001', date: isoDaysAgo(2), expectedReceipt: isoDaysAhead(1), fromBranchId: 'br-erode', fromWarehouseId: 'wh-erode-main', toBranchId: 'br-salem', toWarehouseId: 'wh-salem-stock', items: [{ productId: 'p-1', productName: 'Demo Smart X5 5G', qty: 3 }], reason: 'Weekend showroom demand rebalancing', staffName: 'Senthil Kumar', status: 'in_transit' },
    { id: 'tr-2', transferNo: 'TRF-2026-002', date: isoDaysAgo(8), expectedReceipt: isoDaysAgo(6), fromBranchId: 'br-erode', fromWarehouseId: 'wh-erode-main', toBranchId: 'br-cbe', toWarehouseId: 'wh-cbe-dist', items: [{ productId: 'p-22', productName: '15.6-Inch Business Laptop', qty: 2 }], reason: 'Corporate enquiry allocation', staffName: 'Senthil Kumar', status: 'received' },
    { id: 'tr-3', transferNo: 'TRF-2026-003', date: isoDaysAgo(1), expectedReceipt: isoDaysAhead(2), fromBranchId: 'br-cbe', fromWarehouseId: 'wh-cbe-dist', toBranchId: 'br-erode', toWarehouseId: 'wh-erode-main', items: [{ productId: 'p-13', productName: '65W USB-C Charging Adapter', qty: 10 }], reason: 'Replenish Erode low-stock charger shelf', staffName: 'Nithya Shree', status: 'approved' },
  ];

  const stockAudits: StockAudit[] = [
    { id: 'aud-1', auditNo: 'AUD-2026-01', date: isoDaysAgo(5), branchId: 'br-erode', warehouseId: 'wh-erode-main', categoryScope: 'Android Smartphones', expectedCount: 48, verifiedCount: 48, missingCount: 0, unexpectedCount: 0, discrepancyValue: 0, status: 'closed', conductedBy: 'Senthil Kumar' },
    { id: 'aud-2', auditNo: 'AUD-2026-02', date: isoDaysAgo(2), branchId: 'br-salem', warehouseId: 'wh-salem-stock', categoryScope: 'Mobile Accessories', expectedCount: 162, verifiedCount: 159, missingCount: 3, unexpectedCount: 0, discrepancyValue: toPaise(1470), status: 'pending_approval', conductedBy: 'Suresh Babu', notes: '3 screen protector units pending recount.' },
  ];

  const damageRecords: DamageRecord[] = [
    { id: 'dmg-1', ref: 'DMG-001', date: isoDaysAgo(6), branchId: 'br-erode', productId: 'p-3', productName: 'Demo Note 14 Pro 5G', deviceRef: makeFakeImei(6501), qty: 1, damageCategory: 'Cracked Back Glass', condition: 'Handling damage in stockroom', estimatedValue: toPaise(19200), disposition: 'refurbish', status: 'open' },
    { id: 'dmg-2', ref: 'DMG-002', date: isoDaysAgo(12), branchId: 'br-salem', productId: 'p-19', productName: 'Smartphone Protective Case', qty: 4, damageCategory: 'Torn Packaging', condition: 'Unsaleable box', estimatedValue: toPaise(560), disposition: 'clearance', status: 'approved' },
  ];

  // 18. Spare Parts (18)
  const sparePartSeeds: Array<[string, string, SparePart['category'], string[], number, number, number]> = [
    ['SP-DSP-01', '6.5" AMOLED Display Assembly', 'display', ['Demo Smart X5 5G'], 2800, 4200, 8],
    ['SP-DSP-02', '6.67" OLED Display Module', 'display', ['Demo Note 14 Pro 5G', 'Demo Edge Fusion 5G'], 3200, 4800, 5],
    ['SP-DSP-03', '6.1" OLED Display Assembly', 'display', ['Demo Smart A15 5G'], 9500, 12900, 3],
    ['SP-BAT-01', '5000mAh Li-Po Battery Pack', 'battery', ['Demo Smart X5 5G', 'Demo Note 14 Pro 5G'], 680, 1299, 18],
    ['SP-BAT-02', '5500mAh Fast-Charge Battery', 'battery', ['Demo Nord Neo 5G', 'Demo Vision V40 5G'], 790, 1499, 12],
    ['SP-BAT-03', 'Laptop 45Wh Replacement Battery', 'battery', ['15.6-Inch Business Laptop'], 2100, 3200, 6],
    ['SP-CHG-01', 'USB-C Charging Port Sub-board', 'charging_port', ['Universal Android'], 220, 650, 22],
    ['SP-SPK-01', 'Bottom Loudspeaker Module', 'speaker', ['Demo Smart X5 5G'], 190, 550, 14],
    ['SP-MIC-01', 'Primary MEMS Microphone Flex', 'microphone', ['Universal Android'], 150, 450, 20],
    ['SP-CAM-01', '50MP Rear Camera Module', 'camera', ['Demo Smart X5 5G', 'Demo Note 14 Pro 5G'], 1450, 2400, 6],
    ['SP-BTN-01', 'Power & Volume Side Flex', 'button', ['Demo Smart X5 5G'], 120, 390, 15],
    ['SP-KBD-01', '15.6" Backlit Laptop Keyboard', 'keyboard', ['15.6-Inch Business Laptop'], 1650, 2600, 4],
  ];

  const spareParts: SparePart[] = sparePartSeeds.map(([code, name, category, compatibleModels, cost, price, qty], i) => ({
    id: `sp-${i + 1}`,
    code,
    name,
    category,
    compatibleModels,
    supplierId: i % 2 === 0 ? 'sup-6' : 'sup-12',
    acquisitionCost: toPaise(cost),
    sellingPrice: toPaise(price),
    availableQty: qty,
    allocatedQty: i % 3 === 0 ? 1 : 0,
    reorderLevel: 5,
    location: `BIN-S${i + 1}`,
    branchId: 'br-erode',
  }));

  // 19. Service Requests (18)
  const techs = staff.filter((s) => s.roleId === 'technician');
  const serviceStatuses: ServiceRequest['status'][] = [
    'received', 'awaiting_diagnosis', 'estimate_prepared', 'in_repair', 'awaiting_parts', 'quality_check', 'ready', 'delivered', 'closed',
  ];
  const problems = ['Cracked display glass', 'Rapid battery drain', 'USB-C charging port loose', 'Low earpiece volume', 'Rear camera focus issue', 'Laptop keyboard keys unresponsive'];

  const serviceRequests: ServiceRequest[] = Array.from({ length: 18 }, (_, i) => {
    const status = serviceStatuses[i % serviceStatuses.length];
    const cust = customers[i % customers.length];
    const part = spareParts[i % spareParts.length];
    const isOverdue = i === 1 || i === 4; // Guarantee 2 realistic overdue repair alerts
    const estDate = isOverdue ? isoDaysAgo(2 + i) : isoDaysAhead(2 + (i % 5));
    const labor = toPaise(450 + (i % 3) * 200);
    const partsSub = part.sellingPrice;
    const tax = Math.round(((partsSub + labor) * 18) / 100);
    const total = partsSub + labor + tax;

    return {
      id: `srv-${i + 1}`,
      ticketNo: `SRV-${String(202601 + i)}`,
      date: isoDaysAgo(isOverdue ? 8 : i),
      estimatedCompletion: estDate,
      customerId: cust.id,
      customerName: cust.name,
      branchId: i % 3 === 1 ? 'br-salem' : 'br-erode',
      deviceType: i % 5 === 0 ? 'Laptop' : 'Smartphone',
      brand: ['Samsung', 'Apple', 'OnePlus', 'Xiaomi', 'HP'][i % 5],
      model: ['Demo Smart X5 5G', 'Demo Smart A15 5G', 'Demo Nord Neo 5G', 'Demo Note 14 Pro 5G', '15.6-Inch Business Laptop'][i % 5],
      deviceRef: makeFakeImei(4000 + i),
      condition: 'Minor surface scratches observed on intake',
      reportedProblem: problems[i % problems.length],
      accessoriesReceived: 'Device only',
      isUnderWarranty: i % 4 === 0,
      technicianId: techs[i % techs.length].id,
      status,
      diagnosis: ['estimate_prepared', 'in_repair', 'awaiting_parts', 'quality_check', 'ready', 'delivered', 'closed'].includes(status)
        ? {
            date: isoDaysAgo(Math.max(0, i - 1)),
            symptom: problems[i % problems.length],
            observedCondition: 'Visual and functional manual inspection completed.',
            identifiedIssue: `Requires ${part.name} replacement`,
            feasibility: 'repairable',
            notes: 'Customer informed of illustrative estimate.',
          }
        : undefined,
      partsUsed: [
        {
          partId: part.id,
          partName: part.name,
          qty: 1,
          unitPrice: part.sellingPrice,
          unitCost: part.acquisitionCost,
          consumed: ['ready', 'delivered', 'closed'].includes(status),
        },
      ],
      laborCharge: labor,
      otherCharge: 0,
      discount: 0,
      taxAmount: tax,
      warrantyCoverageAmount: 0,
      totalEstimate: total,
      paidAmount: ['delivered', 'closed'].includes(status) ? total : 0,
    };
  });

  // 20. Warranty Claims (8) & Supplier RMAs (6)
  const warrantyClaims: WarrantyClaim[] = Array.from({ length: 8 }, (_, i) => {
    const w = warranties[i];
    return {
      id: `wc-${i + 1}`,
      claimNo: `WCL-${String(101 + i)}`,
      date: isoDaysAgo(i * 3),
      warrantyId: w.id,
      warrantyNo: w.warrantyNo,
      customerId: w.customerId,
      branchId: w.branchId,
      productName: w.productName,
      deviceRef: w.deviceRef,
      reportedFault: ['Charging failure', 'Display flicker', 'Speaker distortion', 'Battery swelling observed'][i % 4],
      eligibility: 'eligible',
      resolution: i % 3 === 0 ? 'replacement' : 'repair',
      serviceTicketNo: serviceRequests[i]?.ticketNo,
      assignedStaffId: techs[i % techs.length].id,
      status: i < 5 ? (['registered', 'eligibility_review', 'inspection', 'approved'] as const)[i % 4] : 'resolved',
    };
  });

  const supplierRMAs: SupplierRMA[] = Array.from({ length: 6 }, (_, i) => ({
    id: `rma-${i + 1}`,
    rmaNo: `RMA-${String(501 + i)}`,
    date: isoDaysAgo(i * 4),
    expectedResponse: isoDaysAhead(5 + i),
    supplierId: suppliers[i % 4].id,
    branchId: branches[i % branches.length].id,
    purchaseInvRef: purchaseInvoices[i].invNo,
    productId: products[i].id,
    productName: products[i].name,
    deviceRef: makeFakeImei(3000 + i),
    defectDescription: ['Display dead pixels', 'Power IC fault', 'Audio jack defect'][i % 3],
    requestedResolution: (['replacement', 'credit', 'repair'] as const)[i % 3],
    status: (['awaiting_approval', 'dispatched', 'awaiting_response', 'replacement_received', 'closed'] as const)[i % 5],
  }));

  // 21. Expenses (24) & Cash Counter Sessions (3)
  const expCats: Expense['category'][] = ['rent', 'electricity', 'salaries', 'internet', 'advertising', 'transport', 'maintenance', 'service_center', 'packaging', 'office'];
  const expenses: Expense[] = Array.from({ length: 24 }, (_, i) => {
    const cat = expCats[i % expCats.length];
    const amt = cat === 'rent' ? 45000 : cat === 'salaries' ? 120000 : cat === 'electricity' ? 11500 : 2500 + (i % 5) * 1200;
    return {
      id: `exp-${i + 1}`,
      expenseNo: `EXP-${String(901 + i)}`,
      date: isoDaysAgo(i * 3),
      branchId: branches[i % branches.length].id,
      category: cat,
      description: `Monthly ${cat.replace('_', ' ')} — ${branches[i % branches.length].shortName} (Demo)`,
      amount: toPaise(amt),
      method: cat === 'packaging' || cat === 'transport' ? 'cash' : 'bank_transfer',
      payee: `${cat.toUpperCase()} Vendor (Demo)`,
      status: 'approved',
    };
  });

  const cashCounters: CashCounterSession[] = branches.map((b, i) => ({
    id: `cc-${i + 1}`,
    sessionNo: `CC-${b.code}-${now.toISOString().slice(0, 10).replace(/-/g, '')}`,
    branchId: b.id,
    cashierName: staff.find((s) => s.branchId === b.id && s.roleId === 'billing')?.name || 'Divya Bharathi',
    counterRef: `POS-0${i + 1}`,
    date: now.toISOString(),
    openingCash: toPaise(15000),
    cashSales: toPaise(18500 + i * 4200),
    cashAdvances: toPaise(3000),
    otherCashIn: 0,
    cashRefunds: 0,
    cashSupplierPayments: 0,
    cashExpenses: toPaise(1200),
    expectedClosing: toPaise(35300 + i * 4200),
    status: 'open',
  }));

  // 22. Notifications & Activity Logs
  const notifications: NotificationItem[] = [
    { id: 'ntf-1', type: 'reorder', priority: 'critical', title: 'Low Stock: 65W USB-C Charging Adapter', message: 'Erode Main has only 3 units available vs reorder point of 12.', link: '/reorder', createdAt: isoDaysAgo(0), isRead: false, isDismissed: false },
    { id: 'ntf-2', type: 'repair', priority: 'high', title: '2 Repair Tickets Overdue', message: 'Pending service jobs have crossed their promised completion date.', link: '/service-requests', createdAt: isoDaysAgo(0), isRead: false, isDismissed: false },
    { id: 'ntf-3', type: 'approval', priority: 'high', title: 'Discount Approval Pending', message: 'DISC-001 requests 8.1% discount on Demo Ultra Pro Max 15.', link: '/discount-approvals', createdAt: isoDaysAgo(1), isRead: false, isDismissed: false },
    { id: 'ntf-4', type: 'ageing', priority: 'medium', title: 'Aged Inventory Over 90 Days', message: 'Review slow-moving smartphones and consider bundle offers.', link: '/analytics/inventory', createdAt: isoDaysAgo(1), isRead: false, isDismissed: false },
    { id: 'ntf-5', type: 'warranty', priority: 'medium', title: '5 Open Warranty Claims', message: 'Customer warranty claims await inspection or replacement approval.', link: '/warranty-claims', createdAt: isoDaysAgo(2), isRead: false, isDismissed: false },
    { id: 'ntf-6', type: 'purchase', priority: 'low', title: '3 Purchase Orders In Transit', message: 'Expected deliveries ready for goods receipt and IMEI registration.', link: '/goods-receipts', createdAt: isoDaysAgo(2), isRead: true, isDismissed: false },
  ];

  const activityLogs: ActivityLog[] = [
    { id: 'act-1', timestamp: isoDaysAgo(0), staffName: 'Karthik Vel', role: 'admin', entityType: 'System', entityRef: 'DB-SEED', action: 'Initialized', summary: 'Coherent demonstration dataset initialized locally in IndexedDB.' },
    { id: 'act-2', timestamp: isoDaysAgo(1), staffName: 'Prakash Narayanan', role: 'sales', entityType: 'DiscountApproval', entityRef: 'DISC-001', action: 'Requested', summary: 'Requested 8.1% discount on Demo Ultra Pro Max 15 for VIP customer.' },
    { id: 'act-3', timestamp: isoDaysAgo(2), staffName: 'Senthil Kumar', role: 'inventory', entityType: 'StockTransfer', entityRef: 'TRF-2026-001', action: 'Dispatched', summary: 'Dispatched 3x Demo Smart X5 5G from Erode Main to Salem Centre.' },
    { id: 'act-4', timestamp: isoDaysAgo(3), staffName: 'Mohan Dass', role: 'purchase', entityType: 'PurchaseOrder', entityRef: 'LEO-PO-301', action: 'Issued', summary: 'Issued local purchase order to Apex Mobile Distributors.' },
    { id: 'act-5', timestamp: isoDaysAgo(4), staffName: 'Vigneshwaran T', role: 'technician', entityType: 'ServiceRequest', entityRef: 'SRV-202604', action: 'Diagnosed', summary: 'Completed manual diagnosis and prepared spare parts estimate.' },
  ];

  // Atomic bulk insert
  await db.transaction('rw', db.tables, async () => {
    await db.settings.put(settings);
    await db.branches.bulkPut(branches);
    await db.warehouses.bulkPut(warehouses);
    await db.staff.bulkPut(staff);
    await db.brands.bulkPut(brands);
    await db.categories.bulkPut(categories);
    await db.suppliers.bulkPut(suppliers);
    await db.products.bulkPut(products);
    await db.variants.bulkPut(variants);
    await db.customers.bulkPut(customers);
    await db.compatibilities.bulkPut(compatibilities);
    await db.bundles.bulkPut(bundles);
    await db.devices.bulkPut(devices);
    await db.inventoryLots.bulkPut(inventoryLots);
    await db.stockMovements.bulkPut(stockMovements);
    await db.salesInvoices.bulkPut(salesInvoices);
    await db.warranties.bulkPut(warranties);
    await db.payments.bulkPut(payments);
    await db.loyaltyTransactions.bulkPut(loyaltyTransactions);
    await db.enquiries.bulkPut(enquiries);
    await db.quotations.bulkPut(quotations);
    await db.salesOrders.bulkPut(salesOrders);
    await db.salesReturns.bulkPut(salesReturns);
    await db.reservations.bulkPut(reservations);
    await db.advances.bulkPut(advances);
    await db.discountApprovals.bulkPut(discountApprovals);
    await db.deviceExchanges.bulkPut(deviceExchanges);
    await db.refurbishments.bulkPut(refurbishments);
    await db.purchaseRequisitions.bulkPut(purchaseRequisitions);
    await db.purchaseOrders.bulkPut(purchaseOrders);
    await db.goodsReceipts.bulkPut(goodsReceipts);
    await db.purchaseInvoices.bulkPut(purchaseInvoices);
    await db.purchaseReturns.bulkPut(purchaseReturns);
    await db.stockTransfers.bulkPut(stockTransfers);
    await db.stockAudits.bulkPut(stockAudits);
    await db.damageRecords.bulkPut(damageRecords);
    await db.spareParts.bulkPut(spareParts);
    await db.serviceRequests.bulkPut(serviceRequests);
    await db.warrantyClaims.bulkPut(warrantyClaims);
    await db.supplierRMAs.bulkPut(supplierRMAs);
    await db.expenses.bulkPut(expenses);
    await db.cashCounters.bulkPut(cashCounters);
    await db.notifications.bulkPut(notifications);
    await db.activityLogs.bulkPut(activityLogs);
  });
}
