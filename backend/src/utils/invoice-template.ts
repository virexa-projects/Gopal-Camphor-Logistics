import type { IOrder } from "../models/order.model.js";
import { applyOrderRoundOff, computeOrderGstSlabs, computeOrderLineBreakdowns, normalizeOrderDiscounts, resolveOrderDiscountRates, splitCgstSgst } from "./order-totals.js";
import { resolveCompanyDefaults, type OrderExcelCompanyMeta } from "./order-excel-layout.js";

function formatMoney(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(amount);
}

export function renderInvoiceHtml(rawOrder: IOrder, store?: any, companyInput?: OrderExcelCompanyMeta | null): string {
  const company = resolveCompanyDefaults(companyInput);
  const order = normalizeOrderDiscounts(rawOrder);
  const invoiceDate = order.date || new Date(order.createdAt).toISOString().slice(0, 10);
  const formattedTime = new Date(order.createdAt).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const subtotal = order.subtotal;
  const gst = order.gst;
  const camphorDisc = Math.round((order.camphorDiscount || 0) * 100) / 100;
  const otherDisc = Math.round((order.otherDiscount || 0) * 100) / 100;
  const { camphorDiscountRate, otherDiscountRate } = resolveOrderDiscountRates(order, store);
  const couponDisc = Math.round((order.couponDiscount || 0) * 100) / 100;
  const discount = Math.round(Math.min(order.discount || 0, subtotal) * 100) / 100;
  const taxableSubtotal = Math.max(0, Math.round((subtotal - discount) * 100) / 100);
  const { cgst, sgst } = splitCgstSgst(gst);
  const gstSlabs = computeOrderGstSlabs(order.lines, camphorDisc, otherDisc, discount);
  const { roundOff, total: grandTotal } = applyOrderRoundOff(taxableSubtotal + gst);
  const roundOffText = roundOff > 0 ? `+${formatMoney(roundOff)}` : roundOff < 0 ? `-${formatMoney(Math.abs(roundOff))}` : formatMoney(0);
  const breakdowns = computeOrderLineBreakdowns(
    order.lines,
    camphorDisc,
    otherDisc,
    discount
  );

  const rawMapsUrl =
    order.mapsUrl ||
    (order.latitude && order.longitude
      ? `https://www.google.com/maps?q=${order.latitude},${order.longitude}`
      : "");
  const mapsLink = /^https?:\/\//i.test(rawMapsUrl) ? rawMapsUrl : "";
  const excelTokenSuffix = order.shareToken
    ? `?token=${encodeURIComponent(order.shareToken)}`
    : "";

  const itemRows = order.lines
    .map((line, idx) => {
      const b = breakdowns[idx];
      return `
      <tr>
        <td class="col-num" style="text-align: center; color: #64748b;">${idx + 1}</td>
        <td class="col-item">
          <strong style="color: #0f172a;">${escapeHtml(line.name)}</strong>
          ${line.code || line.productNo ? `<div style="font-size: 11px; color: #64748b; font-family: monospace; margin-top: 1px;">${[line.code ? `Code: ${escapeHtml(line.code)}` : "", line.productNo ? `Product No: ${escapeHtml(line.productNo)}` : ""].filter(Boolean).join(" &middot; ")}</div>` : ""}
        </td>
        <td style="color: #334155;">${line.specification ? escapeHtml(line.specification) : "—"}</td>
        <td class="col-unit" style="text-align: center; color: #475569;">${escapeHtml(line.unit || "pack")}</td>
        <td class="col-qty" style="text-align: center; font-weight: 600;">${line.quantity}</td>
        <td class="col-rate" style="text-align: right; font-family: monospace;">${formatMoney(line.unitPrice)}</td>
        <td style="text-align: right; font-family: monospace; color: ${b?.discount ? "#059669" : "#94a3b8"};">
          <div>${b?.discount ? `-${formatMoney(b.discount)}` : "₹0.00"}</div>
          <div style="font-size: 10px; color: ${b?.discount ? "#059669" : "#94a3b8"};">(${b?.discountRate ?? 0}%)</div>
        </td>
        <td style="text-align: right; font-family: monospace; color: #475569;">
          <div>${formatMoney(b?.cgstAmount ?? 0)}</div>
          <div style="font-size: 10px; color: #94a3b8;">(${b?.cgstRate ?? 0}%)</div>
        </td>
        <td style="text-align: right; font-family: monospace; color: #475569;">
          <div>${formatMoney(b?.sgstAmount ?? 0)}</div>
          <div style="font-size: 10px; color: #94a3b8;">(${b?.sgstRate ?? 0}%)</div>
        </td>
        <td class="col-amt" style="text-align: right; font-weight: 600; font-family: monospace;">${formatMoney(line.lineTotal)}</td>
      </tr>
    `;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Tax Invoice - ${escapeHtml(order.orderNumber)} - Gopal Karpooram</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: #f8fafc;
      color: #0f172a;
      padding: 24px 16px;
      line-height: 1.5;
    }
    .invoice-card {
      max-width: 800px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.05);
      padding: 32px 28px;
    }
    .actions-bar {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      margin-bottom: 24px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #e11d48;
      color: #ffffff;
      border: none;
      border-radius: 8px;
      padding: 10px 18px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      text-decoration: none;
    }
    .btn:hover { background: #be123c; }
    .btn:disabled { opacity: 0.6; cursor: not-allowed; }
    .btn-outline {
      background: #ffffff;
      color: #0f172a;
      border: 1px solid #cbd5e1;
    }
    .btn-outline:hover { background: #f1f5f9; }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #f1f5f9;
      padding-bottom: 20px;
      margin-bottom: 24px;
      gap: 16px;
      flex-wrap: wrap;
    }
    .brand h1 {
      font-size: 22px;
      font-weight: 800;
      color: #e11d48;
      letter-spacing: -0.5px;
    }
    .brand p { font-size: 12px; color: #64748b; margin-top: 2px; }
    .invoice-meta { text-align: right; }
    .invoice-badge {
      display: inline-block;
      background: #ffe4e6;
      color: #be123c;
      font-weight: 700;
      font-size: 13px;
      padding: 4px 10px;
      border-radius: 6px;
      margin-bottom: 6px;
    }
    .meta-text { font-size: 12px; color: #64748b; }
    .grid-2 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 20px;
      margin-bottom: 28px;
    }
    .info-box {
      background: #f8fafc;
      border: 1px solid #f1f5f9;
      border-radius: 10px;
      padding: 16px;
    }
    .info-title {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #64748b;
      margin-bottom: 6px;
    }
    .info-box p { font-size: 13px; color: #334155; }
    .location-banner {
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      border-radius: 10px;
      padding: 14px 16px;
      margin-bottom: 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }
    .location-text { font-size: 12px; color: #065f46; font-weight: 500; }
    .location-btn {
      background: #059669;
      color: #fff;
      font-size: 11px;
      font-weight: 600;
      padding: 6px 12px;
      border-radius: 6px;
      text-decoration: none;
    }
    .table-wrap { overflow-x: auto; margin-bottom: 24px; }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th {
      background: #f8fafc;
      color: #475569;
      font-weight: 600;
      text-align: left;
      padding: 10px 10px;
      border-bottom: 1px solid #e2e8f0;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }
    th.col-num, td.col-num { width: 5%; text-align: center; }
    th.col-item, td.col-item { text-align: left; }
    th.col-unit, td.col-unit { width: 14%; text-align: center; }
    th.col-qty, td.col-qty { width: 10%; text-align: center; }
    th.col-rate, td.col-rate { width: 13%; text-align: right; }
    th.col-gst, td.col-gst { width: 10%; text-align: center; }
    th.col-amt, td.col-amt { width: 16%; text-align: right; }
    td {
      padding: 10px 10px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
    }
    .totals-wrap {
      display: flex;
      justify-content: flex-end;
      margin-bottom: 28px;
    }
    .totals-box {
      width: 100%;
      max-width: 320px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 16px;
    }
    .totals-row {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      color: #475569;
      margin-bottom: 6px;
    }
    .totals-row.grand {
      border-top: 1px solid #cbd5e1;
      padding-top: 8px;
      margin-top: 8px;
      font-size: 16px;
      font-weight: 800;
      color: #0f172a;
    }
    .footer {
      border-top: 1px solid #e2e8f0;
      padding-top: 16px;
      text-align: center;
      font-size: 11px;
      color: #94a3b8;
    }

    /* Clean Standard A4 Print Stylesheet */
    @page {
      size: A4 portrait;
      margin: 12mm 10mm;
    }
    @media print {
      body {
        background: #fff !important;
        padding: 0 !important;
        margin: 0 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .invoice-card {
        border: none !important;
        box-shadow: none !important;
        padding: 0 !important;
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
      }
      .actions-bar,
      .location-banner {
        display: none !important;
      }
      /* Prevent horizontal scrollbars on A4 print */
      .table-wrap {
        overflow: visible !important;
        margin-bottom: 20px !important;
      }
      table {
        width: 100% !important;
        max-width: 100% !important;
        border-collapse: collapse !important;
      }
      th, td {
        padding: 8px 10px !important;
        font-size: 12px !important;
      }
      .totals-wrap {
        margin-bottom: 24px !important;
      }
      .totals-box {
        max-width: 320px !important;
        padding: 14px !important;
      }
      .location-banner {
        padding: 10px 14px !important;
        margin-bottom: 20px !important;
      }
      .location-btn {
        display: none !important;
      }
      .grid-2 {
        gap: 16px !important;
        margin-bottom: 24px !important;
      }
      .info-box {
        padding: 14px !important;
      }
    }
  </style>
</head>
<body>
  <div class="invoice-card">
    <div class="actions-bar">
      <a href="/api/orders/${escapeHtml(order.orderNumber)}/excel${escapeHtml(excelTokenSuffix)}" class="btn" style="background: #16a34a; text-decoration: none;">
        📊 Download Excel (.xlsx)
      </a>
      <button type="button" class="btn btn-outline" id="btnPrint">
        🖨 Print Invoice (A4)
      </button>
      <button type="button" class="btn" id="btnDownload">
        ⬇ Download PDF
      </button>
    </div>

    <div class="header">
      <div class="brand">
        <h1>${escapeHtml(company.companyName)}</h1>
        <p style="font-weight: 600; font-size: 13px; color: #1e293b; margin-top: 3px;">${escapeHtml(company.address)}</p>
        <p style="font-size: 12px; color: #475569;">${escapeHtml(company.city)}, ${escapeHtml(company.state)} (State Code: ${escapeHtml(company.stateCode)})</p>
        <p style="font-size: 11px; color: #64748b; margin-top: 3px;">
          GSTIN: <strong>${escapeHtml(company.gstin)}</strong> &bull; PAN: <strong>${escapeHtml(company.pan)}</strong> &bull; Email: <strong>${escapeHtml(company.email)}</strong>
        </p>
      </div>
      <div class="invoice-meta">
        <div class="invoice-badge">${escapeHtml(order.orderNumber)}</div>
        <p class="meta-text">Date: <strong>${invoiceDate}</strong></p>
        <p class="meta-text">Time: ${formattedTime}</p>
      </div>
    </div>

    <div class="grid-2">
      <div class="info-box">
        <div class="info-title">Billed To (Store / Agency Outlet)</div>
        <p style="font-weight: 700; font-size: 14px; color: #0f172a; margin-bottom: 3px;">
          ${escapeHtml(store?.name || order.storeName || "Customer Outlet")}
          ${(store?.code || order.storeId) ? `<span style="font-size: 11px; background: #e2e8f0; color: #1e293b; padding: 2px 6px; border-radius: 4px; margin-left: 6px; font-weight: 700;">${escapeHtml(store?.code || order.storeId)}</span>` : ""}
        </p>
        ${(store?.address) ? `<p style="font-size: 12px; color: #334155; margin-bottom: 2px;">${escapeHtml(store.address)}</p>` : ""}
        <p style="font-size: 12px; color: #475569;">${escapeHtml([store?.area || order.area, store?.city || order.city, store?.district || order.district, store?.state || order.state].filter(Boolean).join(", "))}</p>
        ${(store?.contactPhone || (store as any)?.contactPhone2 || (order as any).storePhone) ? `<p style="margin-top: 3px; font-size: 12px; color: #475569;">Contact Phone: <strong>${escapeHtml([store?.contactPhone, (store as any)?.contactPhone2].filter(Boolean).join(" / ") || (order as any).storePhone)}</strong></p>` : ""}
        <p style="margin-top: 3px; font-size: 11px; color: #64748b;">GSTIN: <strong>${escapeHtml(store?.gst || "Not provided")}</strong> &bull; Pricing: <strong>${escapeHtml(order.agency || "Standard")}</strong></p>
      </div>
      <div class="info-box">
        <div class="info-title">Field Sales Executive</div>
        <p style="font-weight: 700; font-size: 14px; color: #0f172a; margin-bottom: 4px;">${escapeHtml(order.staffName)}</p>
        <p style="font-size: 12px; color: #64748b;">Sales Executive ID: ${escapeHtml(order.staffId)}</p>
        ${order.remark ? `<p style="margin-top: 6px; font-size: 12px; color: #b45309; background: #fef3c7; padding: 4px 8px; border-radius: 4px;"><strong>Remark:</strong> ${escapeHtml(order.remark)}</p>` : ""}
      </div>
    </div>

    ${
      order.latitude && order.longitude
        ? `
      <div class="location-banner">
        <div class="location-text">
          📍 <strong>Verified Physical Store Visit GPS Proof:</strong> ${order.latitude.toFixed(6)}°, ${order.longitude.toFixed(6)}°
          ${order.accuracy ? `(±${order.accuracy}m satellite accuracy)` : ""}
        </div>
        ${mapsLink ? `<a href="${escapeHtml(mapsLink)}" target="_blank" rel="noopener noreferrer" class="location-btn">View on Google Maps ↗</a>` : ""}
      </div>
    `
        : ""
    }

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th class="col-num">#</th>
            <th class="col-item">Item Details</th>
            <th>Specification</th>
            <th class="col-unit">Unit</th>
            <th class="col-qty">Qty</th>
            <th class="col-rate">Rate</th>
            <th style="text-align: right;">Discount</th>
            <th style="text-align: right;">CGST</th>
            <th style="text-align: right;">SGST</th>
            <th class="col-amt">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRows}
        </tbody>
      </table>
    </div>

    <div class="totals-wrap">
      <div class="totals-box">
        <div class="totals-row">
          <span>Subtotal:</span>
          <span style="font-family: monospace;">${formatMoney(subtotal)}</span>
        </div>
        ${
          camphorDisc > 0
            ? `
          <div class="totals-row" style="color: #059669;">
            <span>Camphor Discount${camphorDiscountRate > 0 ? ` (${camphorDiscountRate}%)` : ""}:</span>
            <span style="font-family: monospace;">-${formatMoney(camphorDisc)}</span>
          </div>
        `
            : ""
        }
        ${
          otherDisc > 0
            ? `
          <div class="totals-row" style="color: #059669;">
            <span>Other Product Discount${otherDiscountRate > 0 ? ` (${otherDiscountRate}%)` : ""}:</span>
            <span style="font-family: monospace;">-${formatMoney(otherDisc)}</span>
          </div>
        `
            : ""
        }
        ${
          couponDisc > 0
            ? `
          <div class="totals-row" style="color: #059669;">
            <span>Coupon Discount${order.couponCode ? ` (${escapeHtml(order.couponCode)})` : ""}:</span>
            <span style="font-family: monospace;">-${formatMoney(couponDisc)}</span>
          </div>
        `
            : discount > 0 && camphorDisc === 0 && otherDisc === 0
              ? `
          <div class="totals-row" style="color: #059669;">
            <span>Discount${order.couponCode ? ` (${escapeHtml(order.couponCode)})` : ""}:</span>
            <span style="font-family: monospace;">-${formatMoney(discount)}</span>
          </div>
        `
              : ""
        }
        ${
          discount > 0
            ? `
        <div class="totals-row" style="border-top: 1px dashed #cbd5e1; padding-top: 6px;">
          <span>Taxable Subtotal:</span>
          <span style="font-family: monospace;">${formatMoney(taxableSubtotal)}</span>
        </div>
        `
            : ""
        }
        ${
          gstSlabs.length > 0
            ? gstSlabs
                .map(
                  (slab) => `
        <div class="totals-row">
          <span>${slab.gstRate}% CGST (${slab.cgstRate}%):</span>
          <span style="font-family: monospace;">${formatMoney(slab.cgstAmount)}</span>
        </div>
        <div class="totals-row">
          <span>${slab.gstRate}% SGST (${slab.sgstRate}%):</span>
          <span style="font-family: monospace;">${formatMoney(slab.sgstAmount)}</span>
        </div>
        `
                )
                .join("")
            : `
        <div class="totals-row">
          <span>CGST:</span>
          <span style="font-family: monospace;">${formatMoney(cgst)}</span>
        </div>
        <div class="totals-row">
          <span>SGST:</span>
          <span style="font-family: monospace;">${formatMoney(sgst)}</span>
        </div>
        `
        }
        <div class="totals-row"><span>Round Off:</span><span style="font-family: monospace;">${roundOffText}</span></div>
        <div class="totals-row grand">
          <span>Grand Total:</span>
          <span style="color: #e11d48; font-family: monospace;">${formatMoney(grandTotal)}</span>
        </div>
      </div>
    </div>

    <div class="footer">
      <p>This is a computer-generated official sales tax invoice issued by Gopal Karpooram Field Sales System.</p>
      <p style="margin-top: 4px;">Thank you for your valued business!</p>
    </div>
  </div>

  <script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>
  <script>
    (function() {
      var printBtn = document.getElementById('btnPrint');
      var downloadBtn = document.getElementById('btnDownload');

      if (printBtn) {
        printBtn.addEventListener('click', function() {
          window.print();
        });
      }

      if (downloadBtn) {
        downloadBtn.addEventListener('click', function() {
          var btn = downloadBtn;
          var originalHtml = btn.innerHTML;
          btn.innerHTML = '⏳ Generating PDF...';
          btn.disabled = true;

          function triggerPrintFallback() {
            btn.innerHTML = originalHtml;
            btn.disabled = false;
            window.print();
          }

          if (typeof html2pdf !== 'undefined') {
            var invoiceEl = document.querySelector('.invoice-card');
            var actionsBar = document.querySelector('.actions-bar');
            var locBanner = document.querySelector('.location-banner');
            if (actionsBar) actionsBar.style.display = 'none';
            if (locBanner) locBanner.style.display = 'none';

            var opt = {
              margin: [8, 8, 8, 8],
              filename: 'Tax-Invoice-${escapeHtml(order.orderNumber)}.pdf',
              image: { type: 'jpeg', quality: 0.98 },
              html2canvas: { scale: 2, useCORS: true, logging: false },
              jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
            };

            try {
              html2pdf().set(opt).from(invoiceEl).save().then(function() {
                if (actionsBar) actionsBar.style.display = 'flex';
                if (locBanner) locBanner.style.display = 'flex';
                btn.innerHTML = originalHtml;
                btn.disabled = false;
              }).catch(function(err) {
                console.warn('PDF export error, falling back to print:', err);
                if (actionsBar) actionsBar.style.display = 'flex';
                if (locBanner) locBanner.style.display = 'flex';
                triggerPrintFallback();
              });
            } catch (err) {
              console.warn('html2pdf invocation error:', err);
              if (actionsBar) actionsBar.style.display = 'flex';
              if (locBanner) locBanner.style.display = 'flex';
              triggerPrintFallback();
            }
          } else {
            triggerPrintFallback();
          }
        });
      }
    })();
  </script>
</body>
</html>`;
}

function escapeHtml(str: string): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
