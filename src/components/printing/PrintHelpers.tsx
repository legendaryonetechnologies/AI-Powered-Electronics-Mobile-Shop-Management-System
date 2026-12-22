import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Branch, Customer, SalesInvoice } from '@/types';
import { BRANDING } from '@/config/constants';
import { formatDate, formatINR } from '@/utils/format';

export function BarcodeCanvas({
  value,
  height = 42,
  width = 1.6,
  displayValue = true,
  className,
}: {
  value: string;
  height?: number;
  width?: number;
  displayValue?: boolean;
  className?: string;
}) {
  const ref = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!ref.current || !value) return;
    try {
      JsBarcode(ref.current, value, {
        format: 'CODE128',
        lineColor: '#182237',
        width,
        height,
        displayValue,
        fontSize: 11,
        margin: 4,
      });
    } catch {
      // Fallback for invalid chars
    }
  }, [value, height, width, displayValue]);

  return <svg ref={ref} className={className} />;
}

export function downloadInvoicePDF(invoice: SalesInvoice, customer?: Customer, branch?: Branch): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });

  doc.setFillColor(17, 27, 48);
  doc.rect(0, 0, 595, 76, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('LEO Smart Retail', 40, 34);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(branch?.name || BRANDING.fullName, 40, 50);
  doc.text(BRANDING.invoiceDisclaimer, 40, 64);

  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(`INVOICE: ${invoice.invoiceNo}`, 555, 34, { align: 'right' });
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`Date: ${formatDate(invoice.date)}`, 555, 50, { align: 'right' });
  doc.text(`Status: ${invoice.paymentStatus.toUpperCase()}`, 555, 64, { align: 'right' });

  doc.setTextColor(24, 34, 55);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Bill To:', 40, 102);
  doc.setFont('helvetica', 'normal');
  doc.text(customer?.name || 'Walk-in Customer', 40, 118);
  doc.text(`${customer?.phone || '—'}  |  ${customer?.city || ''}`, 40, 132);
  doc.text(customer?.address || 'Demonstration Address', 40, 146);

  const body = invoice.lines.map((l, i) => [
    i + 1,
    `${l.productName}\n${l.brandName} • ${l.variantName}${l.deviceRef ? `\nRef: ${l.deviceRef}` : ''}`,
    l.qty,
    formatINR(l.unitPrice),
    formatINR(l.discountAmount),
    `${l.taxRatePercent}%`,
    formatINR(l.lineTotal),
  ]);

  autoTable(doc, {
    startY: 168,
    head: [['#', 'Product & Device Reference', 'Qty', 'Unit Price', 'Discount', 'Tax', 'Total']],
    body,
    theme: 'grid',
    headStyles: { fillColor: [79, 70, 229], textColor: 255, fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 6 },
    columnStyles: { 0: { cellWidth: 26 }, 2: { halign: 'center', cellWidth: 36 }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'center', cellWidth: 40 }, 6: { halign: 'right' } },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 18;
  const rows: Array<[string, string]> = [
    ['Subtotal', formatINR(invoice.subtotal)],
    ['Discount Total', `-${formatINR(invoice.discountTotal)}`],
    ['Demonstration Tax', formatINR(invoice.taxTotal)],
    ['Grand Total', formatINR(invoice.total)],
  ];
  if (invoice.exchangeCreditApplied > 0) {
    rows.push(['Exchange Credit Applied', `-${formatINR(invoice.exchangeCreditApplied)}`]);
  }
  if (invoice.advanceApplied > 0) {
    rows.push(['Advance Applied', `-${formatINR(invoice.advanceApplied)}`]);
  }
  rows.push(['Amount Paid', formatINR(invoice.paidAmount)]);
  rows.push(['Outstanding Balance', formatINR(invoice.outstandingAmount)]);

  let y = finalY;
  rows.forEach(([k, v]) => {
    doc.setFont('helvetica', k === 'Grand Total' ? 'bold' : 'normal');
    doc.text(k, 380, y);
    doc.text(v, 555, y, { align: 'right' });
    y += 16;
  });

  doc.setFontSize(8);
  doc.setTextColor(104, 119, 142);
  doc.text('Warranty terms are illustrative demonstration policies. Not a valid tax invoice.', 40, 790);
  doc.text(`Powered by ${BRANDING.companyName} (${BRANDING.companyUrl})`, 40, 804);

  doc.save(`${invoice.invoiceNo}.pdf`);
}

export function downloadTablePDF(
  title: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  filename: string,
): void {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 27, 48);
  doc.text(`LEO Smart Retail — ${title}`, 40, 38);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated: ${formatDate(new Date().toISOString())}  •  ${BRANDING.invoiceDisclaimer}`, 40, 52);

  autoTable(doc, {
    startY: 66,
    head: [headers],
    body: rows.map((r) => r.map(String)),
    theme: 'striped',
    headStyles: { fillColor: [17, 27, 48], fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 4 },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}
