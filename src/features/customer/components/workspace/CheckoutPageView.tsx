import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import type {
  DraftOrderResponse,
  PublicShopProfile,
  SessionMode,
  VerifiedBillSummary,
} from "../../types/customer.types";
import { CustomerButton } from "../ui";
import CouponPaymentPanel from "./CouponPaymentPanel";

interface CheckoutPageViewProps {
  shop: PublicShopProfile;
  sessionMode: SessionMode;
  draftOrder: DraftOrderResponse;
  userEmail?: string;
  initialCouponCode?: string;
  onBackToQueue: () => void;
  onApplyCoupon: (
    orderCode: string,
    couponCode: string
  ) => Promise<VerifiedBillSummary>;
  onRemoveCoupon: (orderCode: string) => Promise<VerifiedBillSummary>;
  onProceedToPayment: (bill: VerifiedBillSummary) => Promise<void>;
  onRequireLogin?: (pendingCouponCode: string) => void;
}

const CheckoutPageView = ({
  shop,
  sessionMode,
  draftOrder,
  userEmail,
  initialCouponCode = "",
  onBackToQueue,
  onApplyCoupon,
  onRemoveCoupon,
  onProceedToPayment,
  onRequireLogin,
}: CheckoutPageViewProps) => {
  const [isLeaving, setIsLeaving] = useState(false);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/60">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-purple-700 dark:text-purple-400">
            Step 2 of 2 • Checkout & Payment ({sessionMode})
          </p>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Order {draftOrder.orderCode} — {shop.shopName}
          </h2>
        </div>

        <CustomerButton
          variant="outline"
          size="sm"
          disabled={isLeaving}
          onClick={() => {
            setIsLeaving(true);
            onBackToQueue();
          }}
          leftIcon={<ArrowLeft className="h-4 w-4" />}
        >
          Back to Queue
        </CustomerButton>
      </div>

      <CouponPaymentPanel
        shop={shop}
        draftOrder={draftOrder}
        userEmail={userEmail}
        initialCouponCode={initialCouponCode}
        onApplyCoupon={onApplyCoupon}
        onRemoveCoupon={onRemoveCoupon}
        onProceedToPayment={onProceedToPayment}
        onRequireLogin={onRequireLogin}
      />
    </div>
  );
};

export default CheckoutPageView;