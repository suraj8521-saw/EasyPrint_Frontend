import { useEffect, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Lock,
  LogIn,
  Receipt,
  Tag,
  X,
} from "lucide-react";
import type {
  DraftOrderResponse,
  PublicShopProfile,
  VerifiedBillSummary,
} from "../../types/customer.types";
import {
  CustomerAlert,
  CustomerBadge,
  CustomerButton,
  CustomerInput,
} from "../ui";

interface CouponPaymentPanelProps {
  shop: PublicShopProfile;
  draftOrder: DraftOrderResponse;
  userEmail?: string;
  initialCouponCode?: string;
  onApplyCoupon: (
    orderCode: string,
    couponCode: string
  ) => Promise<VerifiedBillSummary>;
  onRemoveCoupon: (orderCode: string) => Promise<VerifiedBillSummary>;
  onProceedToPayment: (bill: VerifiedBillSummary) => Promise<void>;
  onRequireLogin?: (pendingCouponCode: string) => void;
}

const CouponPaymentPanel = ({
  shop,
  draftOrder,
  userEmail,
  initialCouponCode = "",
  onApplyCoupon,
  onRemoveCoupon,
  onProceedToPayment,
  onRequireLogin,
}: CouponPaymentPanelProps) => {
  const baseSubtotal = Number(draftOrder.totalAmount) || 0;

  const [bill, setBill] = useState<VerifiedBillSummary>(() => ({
    orderId: draftOrder.orderId,
    orderCode: draftOrder.orderCode,
    shopCode: shop.shopCode,
    subtotalAmount: baseSubtotal,
    discountAmount: 0,
    payableAmount: baseSubtotal,
    coupon: null,
    status: draftOrder.status,
  }));

  const [couponInput, setCouponInput] = useState(initialCouponCode);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);
  const [isRemovingCoupon, setIsRemovingCoupon] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<401 | 403 | null>(null);

  useEffect(() => {
    const nextSubtotal = Number(draftOrder.totalAmount) || 0;
    setBill({
      orderId: draftOrder.orderId,
      orderCode: draftOrder.orderCode,
      shopCode: shop.shopCode,
      subtotalAmount: nextSubtotal,
      discountAmount: 0,
      payableAmount: nextSubtotal,
      coupon: null,
      status: draftOrder.status,
    });
    setCouponInput(initialCouponCode);
    setCouponMessage(null);
    setError(null);
    setAuthStatus(null);
  }, [draftOrder, shop.shopCode, initialCouponCode]);

  const runApplyCoupon = async (rawCode: string) => {
    const normalizedCode = rawCode.trim().toUpperCase();
    if (!normalizedCode) {
      setError("Enter a coupon code first.");
      return;
    }

    setError(null);
    setAuthStatus(null);
    setCouponMessage(null);
    setIsApplyingCoupon(true);
    try {
      const updatedBill = await onApplyCoupon(
        draftOrder.orderCode,
        normalizedCode
      );
      setBill(updatedBill);
      setCouponInput(normalizedCode);
      setCouponMessage(
        updatedBill.coupon?.description ||
          `Coupon ${updatedBill.coupon?.code || normalizedCode} applied — saved ₹${Number(
            updatedBill.discountAmount
          ).toFixed(2)}`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not apply this coupon."
      );
      if (err instanceof Error && err.name === "CouponUnauthorizedError") {
        const code =
          "status" in err && (err.status === 401 || err.status === 403)
            ? err.status
            : 401;
        setAuthStatus(code);
      }
    } finally {
      setIsApplyingCoupon(false);
    }
  };

  useEffect(() => {
    if (userEmail && initialCouponCode.trim() && !bill.coupon) {
      void runApplyCoupon(initialCouponCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userEmail, initialCouponCode]);

  const handleRemove = async () => {
    setError(null);
    setAuthStatus(null);
    setCouponMessage(null);
    setIsRemovingCoupon(true);
    try {
      const updatedBill = await onRemoveCoupon(draftOrder.orderCode);
      setBill(updatedBill);
      setCouponInput("");
      setCouponMessage("Coupon removed.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to remove coupon."
      );
    } finally {
      setIsRemovingCoupon(false);
    }
  };

  const handlePayClick = async () => {
    setError(null);
    setIsPaying(true);
    try {
      await onProceedToPayment(bill);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Payment could not be started."
      );
    } finally {
      setIsPaying(false);
    }
  };

  const handleLoginButtonClick = () => {
    const code = couponInput.trim().toUpperCase();
    if (onRequireLogin) {
      onRequireLogin(code);
      return;
    }
    const returnUrl = encodeURIComponent(
      window.location.pathname + window.location.search
    );
    window.location.assign(`/login?redirect=${returnUrl}`);
  };

  return (
    <div className="space-y-4 rounded-3xl border-2 border-emerald-400/80 bg-white p-5 shadow-xl dark:border-emerald-700/70 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <div>
            <h4 className="text-base font-extrabold text-slate-900 dark:text-white">
              Verified Print Bill • {draftOrder.orderCode}
            </h4>
            <p className="text-xs text-slate-500">
              {shop.shopName} ({shop.shopCode}) • Server-verified pages & rates
            </p>
          </div>
        </div>
        <CustomerBadge variant="emerald" className="px-3 py-1 font-extrabold">
          {bill.status}
        </CustomerBadge>
      </div>

      <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
        {draftOrder.items.map((job) => (
          <div
            key={job.jobId}
            className="flex items-center justify-between py-2.5 text-xs"
          >
            <div>
              <p className="font-bold text-slate-900 dark:text-white">
                {job.fileName}
              </p>
              <p className="text-slate-500">
                {job.verifiedPages} verified pg × {job.copies} copies •{" "}
                {job.colorMode} • {job.paperSize} • {job.printSide} •{" "}
                {job.bindingType}
              </p>
            </div>
            <span className="text-sm font-extrabold text-slate-900 dark:text-white">
              ₹{Number(job.jobCost).toFixed(2)}
            </span>
          </div>
        ))}
      </div>

      <div className="space-y-2.5 rounded-2xl border border-purple-200/80 bg-purple-50/50 p-3.5 dark:border-purple-900/50 dark:bg-purple-950/20">
        <div className="flex items-center justify-between">
          <label className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-200">
            <Tag className="h-3.5 w-3.5 text-purple-600" />
            Coupon / Promo Code
          </label>
          {bill.coupon && (
            <button
              type="button"
              onClick={handleRemove}
              disabled={isRemovingCoupon || isPaying}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-red-600 hover:underline dark:text-red-400"
            >
              <X className="h-3 w-3" />
              <span>{isRemovingCoupon ? "Removing..." : "Remove"}</span>
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <CustomerInput
            type="text"
            value={couponInput}
            disabled={Boolean(bill.coupon) || isApplyingCoupon || isPaying}
            onChange={(e) => {
              setCouponInput(e.target.value.toUpperCase());
              setError(null);
              setAuthStatus(null);
            }}
            placeholder="Enter promo code (e.g. PRINT37)"
            className="py-2 text-xs font-bold uppercase tracking-wider"
          />
          {!bill.coupon ? (
            <CustomerButton
              variant="softPurple"
              size="sm"
              className="shrink-0"
              isLoading={isApplyingCoupon}
              disabled={!couponInput.trim() || isPaying}
              onClick={() => void runApplyCoupon(couponInput)}
            >
              Apply Coupon
            </CustomerButton>
          ) : (
            <CustomerBadge
              variant="emerald"
              className="shrink-0 self-center px-3 py-1.5 text-xs font-extrabold"
            >
              {bill.coupon.code} Applied
            </CustomerBadge>
          )}
        </div>

        {couponMessage && (
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            {couponMessage}
          </p>
        )}
      </div>

      {error && <CustomerAlert variant="error">{error}</CustomerAlert>}

      {authStatus !== null && (
        <div className="flex flex-col gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 sm:flex-row sm:items-center sm:justify-between">
          <span>
            Coupons require a logged-in customer account. Log in to apply{" "}
            <strong>{couponInput.trim().toUpperCase() || "your coupon"}</strong>{" "}
            and return to this bill.
          </span>
          <CustomerButton
            type="button"
            variant="primary"
            size="sm"
            className="shrink-0"
            onClick={handleLoginButtonClick}
            leftIcon={<LogIn className="h-3.5 w-3.5" />}
          >
            Log In to Apply Coupon
          </CustomerButton>
        </div>
      )}

      <div className="space-y-2 rounded-2xl bg-slate-100 p-4 dark:bg-slate-800">
        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
          <span>Document Subtotal</span>
          <span className="font-bold">
            ₹{Number(bill.subtotalAmount).toFixed(2)}
          </span>
        </div>

        {Number(bill.discountAmount) > 0 && (
          <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-400">
            <span>Coupon Discount ({bill.coupon?.code || "PROMO"})</span>
            <span>−₹{Number(bill.discountAmount).toFixed(2)}</span>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 dark:border-slate-700">
          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-800 dark:text-slate-100">
            <Receipt className="h-4 w-4 text-purple-600" />
            Total Payable
          </span>
          <span className="text-xl font-black text-purple-700 dark:text-purple-300">
            ₹{Number(bill.payableAmount).toFixed(2)}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
          <Lock className="h-3.5 w-3.5 text-slate-400" />
          {userEmail
            ? `Receipt & updates for ${userEmail}`
            : "Secure order checkout"}
        </span>

        <CustomerButton
          variant="primary"
          size="lg"
          isLoading={isPaying}
          disabled={!shop.acceptingOrders || Number(bill.payableAmount) < 0}
          onClick={handlePayClick}
          leftIcon={<CreditCard className="h-4 w-4" />}
        >
          {isPaying
            ? "Starting Payment..."
            : `Pay ₹${Number(bill.payableAmount).toFixed(2)}`}
        </CustomerButton>
      </div>
    </div>
  );
};

export default CouponPaymentPanel;