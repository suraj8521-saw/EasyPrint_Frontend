import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  LogIn,
  MapPin,
  Navigation,
  TicketPercent,
  UserCheck,
  UserRound,
  XCircle,
} from "lucide-react";
import type { PublicShopProfile } from "../../types/customer.types";
import { CUSTOMER_THEME } from "../../styles/customerTheme";
import {
  CustomerAlert,
  CustomerBadge,
  CustomerButton,
  CustomerCard,
  CustomerModalShell,
} from "../ui";

interface ShopConfirmationModalProps {
  shop: PublicShopProfile;
  isAuthenticated: boolean;
  userName?: string;
  onConfirmContinue: () => void;
  onLoginRedirect: () => void;
  onCancel: () => void;
}

const ShopConfirmationModal = ({
  shop,
  isAuthenticated,
  userName,
  onConfirmContinue,
  onLoginRedirect,
  onCancel,
}: ShopConfirmationModalProps) => {
  const [step, setStep] = useState<"VERIFY_SHOP" | "CHOOSE_MODE">("VERIFY_SHOP");

  const handleShopVerified = () => {
    if (isAuthenticated) {
      onConfirmContinue();
      return;
    }
    setStep("CHOOSE_MODE");
  };

  return (
    <CustomerModalShell
      title={
        step === "VERIFY_SHOP"
          ? "Confirm Print Shop"
          : `Continue to ${shop.shopName}`
      }
      subtitle={
        step === "VERIFY_SHOP"
          ? "Verify the shop name and address below before sharing your documents."
          : "Print immediately as a guest, or sign in to save orders and apply coupons."
      }
      badgeText={
        step === "VERIFY_SHOP"
          ? "Step 1: Verify Shop"
          : "Step 2: Choose Access Mode"
      }
      badgeIcon={<BadgeCheck className="h-4 w-4 text-emerald-300" />}
      headerRight={
        <span className="rounded-lg bg-black/20 px-2.5 py-1 font-mono text-xs font-bold">
          {shop.shopCode}
        </span>
      }
      onClose={onCancel}
    >
      {step === "VERIFY_SHOP" ? (
        <div className="space-y-4 p-6">
          <CustomerCard variant="subtle" className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className={`mt-0.5 ${CUSTOMER_THEME.iconBoxes.purple}`}>
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    Shop Name
                  </p>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    {shop.shopName}
                  </p>
                </div>
              </div>

              {shop.acceptingOrders ? (
                <CustomerBadge
                  variant="emerald"
                  icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                >
                  Open
                </CustomerBadge>
              ) : (
                <CustomerBadge
                  variant="red"
                  icon={<XCircle className="h-3.5 w-3.5" />}
                >
                  Closed
                </CustomerBadge>
              )}
            </div>

            <div className="mt-3.5 space-y-2 border-t border-slate-200/70 pt-3.5 text-sm dark:border-slate-700/70">
              {shop.landmark && (
                <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
                  <Navigation className="mt-0.5 h-4 w-4 shrink-0 text-purple-600 dark:text-purple-400" />
                  <span>
                    <strong className="font-semibold">Landmark:</strong>{" "}
                    {shop.landmark}
                  </span>
                </div>
              )}

              <div className="flex items-start gap-2.5 text-slate-600 dark:text-slate-400">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-purple-600 dark:text-purple-400" />
                <span>{shop.fullAddress}</span>
              </div>
            </div>
          </CustomerCard>

          {!shop.acceptingOrders && (
            <CustomerAlert variant="warning">
              This shop has temporarily paused new print orders. You can still
              view shop details, or check with the counter staff.
            </CustomerAlert>
          )}

          {isAuthenticated && (
            <CustomerAlert
              variant="info"
              icon={<UserCheck className="h-4 w-4 shrink-0 text-purple-600" />}
            >
              Signed in as <strong>{userName || "Customer"}</strong>
            </CustomerAlert>
          )}

          <CustomerButton
            fullWidth
            size="md"
            onClick={handleShopVerified}
            rightIcon={<ArrowRight className="h-4 w-4" />}
          >
            Yes, Confirm Shop
          </CustomerButton>

          <button
            type="button"
            onClick={onCancel}
            className="w-full cursor-pointer pt-1 text-center text-xs font-medium text-slate-500 transition hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
          >
            Wrong shop? Scan another QR code
          </button>
        </div>
      ) : (
        <div className="space-y-3.5 p-6">
          <button
            type="button"
            onClick={onConfirmContinue}
            className="flex w-full cursor-pointer items-center justify-between rounded-2xl border-2 border-purple-600 bg-purple-700 p-4 text-left text-white shadow-lg shadow-purple-700/20 transition hover:bg-purple-800"
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                <UserRound className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-extrabold">Continue as Guest</p>
                <p className="mt-0.5 text-xs text-purple-100">
                  Fast upload & checkout without logging in
                </p>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onLoginRedirect}
            className="flex w-full cursor-pointer items-center justify-between rounded-2xl border border-purple-200 bg-purple-50/70 p-4 text-left text-slate-900 transition hover:bg-purple-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
          >
            <div className="flex items-start gap-3">
              <div className={`mt-0.5 ${CUSTOMER_THEME.iconBoxes.purple}`}>
                <LogIn className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-extrabold">Login to Continue</p>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
                  <TicketPercent className="h-3.5 w-3.5 text-purple-600" />
                  Unlock promo coupons & save order history
                </p>
              </div>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-purple-700 dark:text-purple-400" />
          </button>

          <button
            type="button"
            onClick={() => setStep("VERIFY_SHOP")}
            className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 pt-1 text-xs font-medium text-slate-500 transition hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to shop details
          </button>
        </div>
      )}
    </CustomerModalShell>
  );
};

export default ShopConfirmationModal;