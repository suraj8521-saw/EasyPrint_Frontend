import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FilePlus2,
  KeyRound,
  PackageCheck,
  Printer,
  Receipt,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type {
  DraftOrderResponse,
  PaymentOrderInitResponse,
  PublicShopProfile,
  SessionMode,
} from "../../types/customer.types";
import { CustomerBadge, CustomerButton } from "../ui";

interface PaymentReceiptViewProps {
  shop: PublicShopProfile;
  sessionMode: SessionMode;
  draftOrder: DraftOrderResponse;
  receipt: PaymentOrderInitResponse;
  userEmail?: string;
  onStartNewOrder: () => void;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatReceiptTimestamp(iso?: string): string {
  if (!iso) {
    return new Date().toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

const PaymentReceiptView = ({
  shop,
  sessionMode,
  draftOrder,
  receipt,
  userEmail,
  onStartNewOrder,
}: PaymentReceiptViewProps) => {
  const [copiedField, setCopiedField] = useState<"KEY" | "CODE" | null>(null);
  const [revealPrivateKey, setRevealPrivateKey] = useState(false);

  const currencySymbol =
    receipt.currency === "INR" ? "₹" : `${receipt.currency} `;
  const formattedDate = formatReceiptTimestamp(receipt.verifiedAt);

  const handleCopy = async (text: string, field: "KEY" | "CODE") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadPrintableReceipt = () => {
    const printWindow = window.open("", "_blank", "width=840,height=940");
    if (!printWindow) return;

    const itemRows = draftOrder.items
      .map(
        (job, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td>
            <strong>${escapeHtml(job.fileName)}</strong><br/>
            <span class="muted">${escapeHtml(job.colorMode)} • ${escapeHtml(
          job.paperSize
        )} • ${escapeHtml(job.printSide)} • Binding: ${escapeHtml(
          job.bindingType
        )}</span>
          </td>
          <td class="num">${job.verifiedPages}</td>
          <td class="num">${job.copies}</td>
          <td class="num">${currencySymbol}${Number(job.jobCost).toFixed(2)}</td>
        </tr>`
      )
      .join("");

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>EasyPrint Expense Receipt - ${escapeHtml(receipt.orderCode)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 28px;
      font-size: 13px;
      line-height: 1.45;
    }
    .sheet {
      max-width: 740px;
      margin: 0 auto;
      border: 1.5px solid #cbd5e1;
      border-radius: 12px;
      padding: 24px 28px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .brand { font-size: 20px; font-weight: 800; letter-spacing: -0.02em; }
    .sub { color: #475569; font-size: 12px; margin-top: 2px; }
    .badge {
      display: inline-block;
      border: 1.5px solid #0f172a;
      padding: 4px 10px;
      border-radius: 999px;
      font-weight: 800;
      font-size: 11px;
      text-transform: uppercase;
    }
    .keys-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-bottom: 18px;
    }
    .key-card {
      border: 1.5px solid #0f172a;
      border-radius: 8px;
      padding: 12px 14px;
      background: #f8fafc;
    }
    .key-card.private {
      border-style: dashed;
      background: #fffbeb;
    }
    .key-val { font-size: 18px; font-weight: 900; letter-spacing: 0.12em; margin-top: 4px; }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px 24px;
      margin-bottom: 18px;
      padding: 12px 14px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
    }
    .label { font-size: 11px; color: #64748b; text-transform: uppercase; font-weight: 700; }
    .val { font-size: 13px; font-weight: 700; color: #0f172a; word-break: break-all; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
    th {
      text-align: left;
      font-size: 11px;
      text-transform: uppercase;
      color: #475569;
      border-bottom: 1.5px solid #cbd5e1;
      padding: 8px 6px;
    }
    td { padding: 9px 6px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    th.num, td.num { text-align: right; }
    .muted { color: #64748b; font-size: 11px; }
    .totals { width: 290px; margin-left: auto; }
    .totals-row { display: flex; justify-content: space-between; padding: 4px 0; }
    .totals-final {
      display: flex;
      justify-content: space-between;
      border-top: 2px solid #0f172a;
      margin-top: 6px;
      padding-top: 8px;
      font-size: 16px;
      font-weight: 900;
    }
    .footer {
      margin-top: 22px;
      padding-top: 12px;
      border-top: 1px solid #e2e8f0;
      font-size: 11px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
    @media print {
      body { padding: 0; }
      .sheet { border: none; padding: 0; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">EasyPrint • Payment & Expense Receipt</div>
        <div class="sub">${escapeHtml(shop.shopName)} (${escapeHtml(
      shop.shopCode
    )})</div>
        <div class="sub">${escapeHtml(shop.fullAddress)}</div>
      </div>
      <div style="text-align:right">
        <span class="badge">${escapeHtml(receipt.paymentStatus)}</span>
        <div class="sub" style="margin-top:6px">Verified: ${escapeHtml(
          formattedDate
        )}</div>
      </div>
    </div>

    <div class="keys-row">
      <div class="key-card">
        <div class="label">Pickup Key (Order Code)</div>
        <div class="key-val">${escapeHtml(receipt.orderCode)}</div>
        <div class="sub">Share at counter to collect printed order</div>
      </div>
      ${
        receipt.customerAccessKey
          ? `<div class="key-card private">
              <div class="label">Customer Private Key (Confidential)</div>
              <div class="key-val">${escapeHtml(receipt.customerAccessKey)}</div>
              <div class="sub">Customer only • Needed only if manual edit/work is requested</div>
            </div>`
          : `<div class="key-card">
              <div class="label">Fulfillment Mode</div>
              <div class="key-val">${escapeHtml(
                receipt.fulfillmentMode || "STANDARD"
              )}</div>
              <div class="sub">Order Status: ${escapeHtml(
                receipt.orderStatus
              )}</div>
            </div>`
      }
    </div>

    <div class="grid">
      <div>
        <div class="label">Order Status & Fulfillment</div>
        <div class="val">${escapeHtml(receipt.orderStatus)} • ${escapeHtml(
      receipt.fulfillmentMode || "STANDARD"
    )}</div>
      </div>
      <div>
        <div class="label">Payment Method</div>
        <div class="val">${escapeHtml(receipt.paymentMethod)} (${escapeHtml(
      receipt.paymentStatus
    )})</div>
      </div>
      <div>
        <div class="label">Transaction ID</div>
        <div class="val">${escapeHtml(receipt.transactionId || "N/A")}</div>
      </div>
      <div>
        <div class="label">Gateway Order ID</div>
        <div class="val">${escapeHtml(receipt.gatewayOrderId || "N/A")}</div>
      </div>
      <div>
        <div class="label">Customer Account</div>
        <div class="val">${escapeHtml(
          userEmail || receipt.customerEmail || "Guest Checkout"
        )}</div>
      </div>
      <div>
        <div class="label">Order UUID</div>
        <div class="val">${escapeHtml(receipt.orderId)}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Document & Print Specification</th>
          <th class="num">Pages</th>
          <th class="num">Copies</th>
          <th class="num">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${itemRows}
      </tbody>
    </table>

    <div class="totals">
      <div class="totals-row">
        <span>Subtotal</span>
        <strong>${currencySymbol}${Number(receipt.subTotal).toFixed(2)}</strong>
      </div>
      <div class="totals-row">
        <span>Discount${
          receipt.appliedCouponCode
            ? ` (${escapeHtml(receipt.appliedCouponCode)})`
            : ""
        }</span>
        <strong>-${currencySymbol}${Number(receipt.discountAmount).toFixed(
      2
    )}</strong>
      </div>
      <div class="totals-final">
        <span>Total Paid (${escapeHtml(receipt.currency)})</span>
        <span>${currencySymbol}${Number(receipt.finalPayableAmount).toFixed(
      2
    )}</span>
      </div>
    </div>

    <div class="footer">
      <span>Shop: ${escapeHtml(shop.shopCode)} • Order: ${escapeHtml(
      receipt.orderCode
    )}</span>
      <span>Valid expense / reimbursement payment receipt</span>
    </div>
  </div>
  <script>
    window.onload = function () {
      window.print();
    };
  </script>
</body>
</html>`;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/90 px-4 py-3.5 dark:border-emerald-800 dark:bg-emerald-950/40">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Payment Verified • {receipt.paymentStatus}
            </p>
            <h2 className="text-base font-black text-slate-900 dark:text-white">
              Expense & Pickup Receipt • {receipt.orderCode}
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CustomerButton
            variant="primary"
            size="sm"
            onClick={handleDownloadPrintableReceipt}
            leftIcon={<Download className="h-4 w-4" />}
          >
            Download Receipt PDF
          </CustomerButton>

          <CustomerButton
            variant="outline"
            size="sm"
            onClick={onStartNewOrder}
            leftIcon={<FilePlus2 className="h-4 w-4" />}
          >
            New Print Order
          </CustomerButton>
        </div>
      </div>

      {/* Main Receipt Sheet */}
      <div className="space-y-5 rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-purple-600" />
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                {shop.shopName}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Shop Code: <strong>{shop.shopCode}</strong> • {shop.fullAddress}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Verified on {formattedDate}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CustomerBadge
              variant="emerald"
              className="px-3 py-1 font-extrabold"
            >
              {receipt.orderStatus}
            </CustomerBadge>
            {receipt.fulfillmentMode && (
              <CustomerBadge variant="purple" className="px-3 py-1 font-bold">
                {receipt.fulfillmentMode}
              </CustomerBadge>
            )}
          </div>
        </div>

        {/* Pickup Key vs Private Access Key */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-purple-200 bg-purple-50/70 p-4 dark:border-purple-800 dark:bg-purple-950/30">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-700 text-white">
                  <PackageCheck className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-purple-700 dark:text-purple-300">
                    Pickup Key (Order Code)
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Used at counter / order lookup to pick up prints
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="rounded-xl bg-white px-3.5 py-1.5 font-mono text-lg font-black tracking-widest text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white">
                {receipt.orderCode}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(receipt.orderCode, "CODE")}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                {copiedField === "CODE" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {receipt.customerAccessKey && (
            <div className="flex flex-col justify-between gap-3 rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50/70 p-4 dark:border-amber-800 dark:bg-amber-950/30">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      Private Key (Customer Only)
                    </p>
                    <p className="text-[11px] text-amber-900/80 dark:text-amber-200/80">
                      Shopkeeper cannot auto-download without this; share only
                      if manual edit/work is needed
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="rounded-xl bg-white px-3.5 py-1.5 font-mono text-lg font-black tracking-widest text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white">
                  {revealPrivateKey
                    ? receipt.customerAccessKey
                    : "•".repeat(receipt.customerAccessKey.length)}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRevealPrivateKey((prev) => !prev)}
                    aria-label={
                      revealPrivateKey ? "Hide private key" : "Show private key"
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100/60 dark:border-amber-700 dark:bg-slate-800 dark:text-amber-200"
                  >
                    {revealPrivateKey ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                    <span>{revealPrivateKey ? "Hide" : "Reveal"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(receipt.customerAccessKey as string, "KEY")
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100/60 dark:border-amber-700 dark:bg-slate-800 dark:text-amber-200"
                  >
                    {copiedField === "KEY" ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/40 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Keep your <strong>Private Key</strong> confidential—the shopkeeper
            does not have it and cannot download your files automatically without
            it. Only provide it if manual editing or manual fulfillment work is
            required.
          </span>
        </div>

        {/* Transaction & Order Metadata Grid */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl bg-slate-50 p-4 text-xs dark:bg-slate-800/60 sm:grid-cols-2">
          <div>
            <p className="font-semibold text-slate-500">Order Code (Pickup Key)</p>
            <p className="mt-0.5 font-mono font-extrabold text-slate-900 dark:text-white">
              {receipt.orderCode}
            </p>
          </div>

          <div>
            <p className="font-semibold text-slate-500">Payment Method</p>
            <p className="mt-0.5 font-extrabold text-slate-900 dark:text-white">
              {receipt.paymentMethod} ({receipt.paymentStatus})
            </p>
          </div>

          <div>
            <p className="font-semibold text-slate-500">Transaction ID</p>
            <p className="mt-0.5 break-all font-mono font-bold text-slate-800 dark:text-slate-200">
              {receipt.transactionId || "—"}
            </p>
          </div>

          <div>
            <p className="font-semibold text-slate-500">Gateway Order ID</p>
            <p className="mt-0.5 break-all font-mono font-bold text-slate-800 dark:text-slate-200">
              {receipt.gatewayOrderId || "—"}
            </p>
          </div>

          <div>
            <p className="font-semibold text-slate-500">Customer</p>
            <p className="mt-0.5 font-bold text-slate-800 dark:text-slate-200">
              {userEmail ||
                receipt.customerEmail ||
                `Guest (${sessionMode})`}
            </p>
          </div>

          <div>
            <p className="font-semibold text-slate-500">Order UUID</p>
            <p className="mt-0.5 break-all font-mono text-[11px] text-slate-600 dark:text-slate-400">
              {receipt.orderId}
            </p>
          </div>

          {receipt.manualReviewReason && (
            <div className="sm:col-span-2">
              <p className="font-semibold text-amber-600">Manual Review Reason</p>
              <p className="mt-0.5 font-bold text-amber-800 dark:text-amber-300">
                {receipt.manualReviewReason}
              </p>
            </div>
          )}
        </div>

        {/* Itemized Print Jobs */}
        <div>
          <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
            Printed Documents ({draftOrder.items.length})
          </h4>
          <div className="divide-y divide-slate-200/80 rounded-2xl border border-slate-200 px-4 dark:divide-slate-800 dark:border-slate-800">
            {draftOrder.items.map((job) => (
              <div
                key={job.jobId}
                className="flex items-center justify-between py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {job.fileName}
                  </p>
                  <p className="text-slate-500">
                    {job.verifiedPages} pg × {job.copies} copies •{" "}
                    {job.colorMode} • {job.paperSize} • {job.printSide} •{" "}
                    {job.bindingType}
                  </p>
                </div>
                <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {currencySymbol}
                  {Number(job.jobCost).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Amount Breakdown */}
        <div className="space-y-2 rounded-2xl bg-slate-100 p-4 dark:bg-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span>Subtotal</span>
            <span className="font-bold">
              {currencySymbol}
              {Number(receipt.subTotal).toFixed(2)}
            </span>
          </div>

          <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-400">
            <span>
              Discount
              {receipt.appliedCouponCode ? ` (${receipt.appliedCouponCode})` : ""}
            </span>
            <span>
              −{currencySymbol}
              {Number(receipt.discountAmount).toFixed(2)}
            </span>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 dark:border-slate-700">
            <span className="text-sm font-extrabold text-slate-900 dark:text-white">
              Total Paid ({receipt.currency})
            </span>
            <span className="text-xl font-black text-emerald-700 dark:text-emerald-400">
              {currencySymbol}
              {Number(receipt.finalPayableAmount).toFixed(2)}
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Download / Save as PDF to attach in expense records
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <CustomerButton
              variant="primary"
              size="md"
              onClick={handleDownloadPrintableReceipt}
              leftIcon={<Printer className="h-4 w-4" />}
            >
              Download Receipt PDF
            </CustomerButton>

            <CustomerButton
              variant="outline"
              size="md"
              onClick={onStartNewOrder}
            >
              Done & Start New Order
            </CustomerButton>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentReceiptView;