import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ensureSeeded } from '@/database/seed';
import { AppShell } from '@/components/navigation/AppShell';
import { BrandLogo } from '@/components/branding/BrandLogo';
import { DeveloperCredit } from '@/components/branding/DeveloperCredit';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { SmartPOSPage } from '@/features/smart-pos/SmartPOSPage';
import { ProductCataloguePage, ProductComparisonPage } from '@/features/catalogue/CataloguePages';
import {
  BarcodesPage,
  BrandsCategoriesPage,
  BundlesPage,
  DamagedStockPage,
  DevicesRegistryPage,
  ProductsPage,
  RefurbishedStockPage,
  StockAuditsPage,
  StockMovementsPage,
  StockTransfersPage,
  VariantsPage,
  WarehousesPage,
} from '@/features/inventory/InventoryPages';
import {
  DiscountApprovalsPage,
  EnquiriesPage,
  PaymentsPage,
  QuotationsPage,
  SalesInvoicesPage,
  SalesOrdersPage,
  SalesReturnsPage,
} from '@/features/sales/SalesPages';
import {
  AdvancesPage,
  CustomerLedgerPage,
  CustomersPage,
  DeviceExchangePage,
  LoyaltyPage,
  ReservationsPage,
} from '@/features/customers/CustomerPages';
import {
  GoodsReceiptsPage,
  PurchaseInvoicesPage,
  PurchaseOrdersPage,
  PurchaseRequisitionsPage,
  PurchaseReturnsPage,
  SupplierPaymentsPage,
  SuppliersPage,
} from '@/features/purchasing/PurchasingPages';
import {
  ServiceRequestsPage,
  SparePartsPage,
  SupplierRMAPage,
  TechniciansPage,
  WarrantiesPage,
  WarrantyClaimsPage,
} from '@/features/service/ServicePages';
import {
  CashCounterPage,
  DaybookPage,
  ExpensesPage,
  FinanceSummaryPage,
  PayablesPage,
  ReceivablesPage,
} from '@/features/finance/FinancePages';
import {
  AssistantPage,
  AttachmentAnalyticsPage,
  DemandForecastPage,
  InventoryAgeingPage,
  ProductRecommendationsPage,
  ProfitabilityPage,
  ReorderRecommendationsPage,
  RetailIntelligencePage,
  SalesAnalyticsPage,
} from '@/features/intelligence/IntelligencePages';
import {
  ActivityHistoryPage,
  BackupRestorePage,
  BranchesPage,
  ImportExportPage,
  NotificationsPage,
  ReportsPage,
  SettingsPage,
  StaffRolesPage,
} from '@/features/admin/AdminPages';

export default function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    ensureSeeded()
      .then(() => {
        if (active) setReady(true);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Failed to initialize local IndexedDB database.');
      });
    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-background text-foreground">
        <div className="max-w-md bg-card border border-border rounded-xl p-6 text-center space-y-3 shadow-sm">
          <BrandLogo size="lg" className="justify-center" />
          <h1 className="font-heading text-lg font-bold text-rose-600">Local Database Error</h1>
          <p className="text-xs text-muted-foreground">{error}</p>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-5 bg-sidebar text-white p-6">
        <BrandLogo size="xl" darkSurface subtitle="Preparing local intelligence workspace..." />
        <div className="w-48 h-1.5 bg-sidebar-active rounded-full overflow-hidden">
          <div className="h-full w-1/2 bg-cyan-400 rounded-full animate-pulse" />
        </div>
        <DeveloperCredit darkSurface />
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Toaster richColors position="top-right" />
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/intelligence" element={<RetailIntelligencePage />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />

          <Route path="/catalogue" element={<ProductCataloguePage />} />
          <Route path="/pos" element={<SmartPOSPage />} />
          <Route path="/comparison" element={<ProductComparisonPage />} />
          <Route path="/enquiries" element={<EnquiriesPage />} />
          <Route path="/quotations" element={<QuotationsPage />} />
          <Route path="/sales-orders" element={<SalesOrdersPage />} />
          <Route path="/invoices" element={<SalesInvoicesPage />} />
          <Route path="/sales-returns" element={<SalesReturnsPage />} />
          <Route path="/bundles" element={<BundlesPage />} />
          <Route path="/payments" element={<PaymentsPage />} />

          <Route path="/products" element={<ProductsPage />} />
          <Route path="/brands-categories" element={<BrandsCategoriesPage />} />
          <Route path="/variants" element={<VariantsPage />} />
          <Route path="/devices" element={<DevicesRegistryPage />} />
          <Route path="/barcodes" element={<BarcodesPage />} />
          <Route path="/warehouses" element={<WarehousesPage />} />
          <Route path="/stock-movements" element={<StockMovementsPage />} />
          <Route path="/stock-transfers" element={<StockTransfersPage />} />
          <Route path="/stock-audits" element={<StockAuditsPage />} />
          <Route path="/damaged-stock" element={<DamagedStockPage />} />
          <Route path="/refurbished-stock" element={<RefurbishedStockPage />} />
          <Route path="/reorder" element={<ReorderRecommendationsPage />} />

          <Route path="/suppliers" element={<SuppliersPage />} />
          <Route path="/purchase-requisitions" element={<PurchaseRequisitionsPage />} />
          <Route path="/purchase-orders" element={<PurchaseOrdersPage />} />
          <Route path="/goods-receipts" element={<GoodsReceiptsPage />} />
          <Route path="/purchase-invoices" element={<PurchaseInvoicesPage />} />
          <Route path="/purchase-returns" element={<PurchaseReturnsPage />} />
          <Route path="/supplier-payments" element={<SupplierPaymentsPage />} />

          <Route path="/customers" element={<CustomersPage />} />
          <Route path="/customer-ledger" element={<CustomerLedgerPage />} />
          <Route path="/reservations" element={<ReservationsPage />} />
          <Route path="/advances" element={<AdvancesPage />} />
          <Route path="/exchange" element={<DeviceExchangePage />} />
          <Route path="/loyalty" element={<LoyaltyPage />} />
          <Route path="/discount-approvals" element={<DiscountApprovalsPage />} />

          <Route path="/service-requests" element={<ServiceRequestsPage />} />
          <Route path="/technicians" element={<TechniciansPage />} />
          <Route path="/spare-parts" element={<SparePartsPage />} />
          <Route path="/warranties" element={<WarrantiesPage />} />
          <Route path="/warranty-claims" element={<WarrantyClaimsPage />} />
          <Route path="/supplier-rma" element={<SupplierRMAPage />} />

          <Route path="/cash-counter" element={<CashCounterPage />} />
          <Route path="/daybook" element={<DaybookPage />} />
          <Route path="/expenses" element={<ExpensesPage />} />
          <Route path="/receivables" element={<ReceivablesPage />} />
          <Route path="/payables" element={<PayablesPage />} />
          <Route path="/finance" element={<FinanceSummaryPage />} />

          <Route path="/analytics/sales" element={<SalesAnalyticsPage />} />
          <Route path="/analytics/forecast" element={<DemandForecastPage />} />
          <Route path="/analytics/recommendations" element={<ProductRecommendationsPage />} />
          <Route path="/analytics/inventory" element={<InventoryAgeingPage />} />
          <Route path="/analytics/profitability" element={<ProfitabilityPage />} />
          <Route path="/analytics/attachment" element={<AttachmentAnalyticsPage />} />
          <Route path="/reports" element={<ReportsPage />} />

          <Route path="/branches" element={<BranchesPage />} />
          <Route path="/staff" element={<StaffRolesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/activity-history" element={<ActivityHistoryPage />} />
          <Route path="/import-export" element={<ImportExportPage />} />
          <Route path="/backup-restore" element={<BackupRestorePage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}
