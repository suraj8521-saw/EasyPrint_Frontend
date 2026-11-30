import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Clock,
  FileText,
  KeyRound,
  Lock,
  LogIn,
  QrCode,
  ScanLine,
  Search,
  Sparkles,
  UserRound,
} from "lucide-react";

import { useAuthSession } from "../../auth/api/authQueries";
import { CUSTOMER_THEME } from "../styles/customerTheme";
import {
  CustomerAlert,
  CustomerBadge,
  CustomerButton,
  CustomerCard,
  CustomerInput,
} from "../components/ui";
import QrScannerBox from "../components/scanner/QrScannerBox";

const CustomerDashboardPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAuthSession();

  const isLoggedIn = Boolean(isAuthenticated && user);

  const [orderCodeInput, setOrderCodeInput] = useState("");
  const [accessKeyInput, setAccessKeyInput] = useState("");
  const [trackFeedback, setTrackFeedback] = useState<string | null>(null);

  const handleShopDetected = (shopCode: string) => {
    navigate(`/scan/${encodeURIComponent(shopCode)}`);
  };

  const handleOrderTrackSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanOrder = orderCodeInput.trim().toUpperCase();
    const cleanKey = accessKeyInput.trim().toUpperCase();

    if (!cleanOrder || !cleanKey) {
      setTrackFeedback(
        "Please enter both your Order ID (e.g., EP-GXHHT3) and 6-character Private Key."
      );
      return;
    }

    setTrackFeedback(
      `Ready to track order ${cleanOrder} with verified access key — live tracking API integration coming next.`
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <CustomerCard
        variant="hero"
        className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-8"
      >
        <div>
          <CustomerBadge
            variant="glass"
            icon={
              isLoggedIn ? (
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              ) : (
                <UserRound className="h-3.5 w-3.5 text-amber-300" />
              )
            }
          >
            {isLoggedIn ? "Customer Workspace" : "Guest Print Workspace"}
          </CustomerBadge>

          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {isLoggedIn
              ? `Welcome back, ${user?.name || "Student"}`
              : "Print & Track in Guest Mode"}
          </h1>
          <p className="mt-1 text-sm text-purple-100">
            {isLoggedIn
              ? "Scan a shop QR code at the counter to print documents, apply coupons, and manage all your orders."
              : "Scan a shop QR code to upload & print immediately, or track an existing order using your Order ID and Private Key."}
          </p>
        </div>

        <CustomerButton
          variant="white"
          size="lg"
          className="shrink-0"
          onClick={() => navigate("/customer/scan")}
          leftIcon={<ScanLine className="h-5 w-5 text-purple-700" />}
        >
          Open Full QR Scanner
        </CustomerButton>
      </CustomerCard>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <CustomerCard className="p-6 lg:col-span-6">
          <div className="mb-4 flex items-center gap-2.5">
            <div className={CUSTOMER_THEME.iconBoxes.purple}>
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Scan Shop QR Code
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scan counter QR or enter shop code to verify shop identity
              </p>
            </div>
          </div>

          <QrScannerBox onShopDetected={handleShopDetected} />
        </CustomerCard>

        <CustomerCard className="flex flex-col justify-between space-y-5 p-6 lg:col-span-6">
          <div>
            <div className="mb-3 flex items-center gap-2.5">
              <div className={CUSTOMER_THEME.iconBoxes.indigo}>
                <Search className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Track Order Status
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Enter Order ID and 6-character Private Key from your receipt
                </p>
              </div>
            </div>

            <form onSubmit={handleOrderTrackSubmit} className="space-y-3">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <CustomerInput
                  type="text"
                  mono
                  value={orderCodeInput}
                  onChange={(e) => {
                    setOrderCodeInput(e.target.value);
                    setTrackFeedback(null);
                  }}
                  placeholder="Order ID (e.g., EP-GXHHT3)"
                />

                <CustomerInput
                  type="text"
                  mono
                  maxLength={8}
                  leftIcon={<KeyRound className="h-4 w-4" />}
                  value={accessKeyInput}
                  onChange={(e) => {
                    setAccessKeyInput(e.target.value);
                    setTrackFeedback(null);
                  }}
                  placeholder="Private Key (6 chars)"
                />
              </div>

              <CustomerButton
                type="submit"
                variant="dark"
                size="md"
                fullWidth
                leftIcon={<Search className="h-4 w-4" />}
              >
                Check Live Order Status
              </CustomerButton>

              {trackFeedback && (
                <CustomerAlert variant="info">{trackFeedback}</CustomerAlert>
              )}
            </form>
          </div>

          <div className="border-t border-slate-200/80 pt-5 dark:border-slate-800">
            <div className="mb-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-purple-600" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {isLoggedIn ? "Your Order History" : "Saved Order History"}
              </h3>
            </div>

            {isLoggedIn ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 py-8 text-center dark:border-slate-800">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  <FileText className="h-5 w-5" />
                </div>
                <p className="mt-2.5 text-sm font-bold text-slate-800 dark:text-slate-200">
                  No past orders yet
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                  All your print orders, live statuses, and 6-character pickup
                  keys will appear here automatically.
                </p>
              </div>
            ) : (
              <CustomerAlert
                variant="warning"
                icon={
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">
                    <Lock className="h-4 w-4" />
                  </div>
                }
              >
                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Order history is hidden in Guest Mode
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    For privacy, guest sessions cannot browse previous orders.
                    Use the <strong>Order ID + Private Key</strong> search box
                    above, or log in to view all your orders and apply promo
                    coupons.
                  </p>
                  <Link
                    to="/auth/login"
                    state={{ from: location }}
                    className={`${CUSTOMER_THEME.buttons.base} rounded-lg bg-purple-700 px-3 py-1.5 text-xs text-white hover:bg-purple-800`}
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Login to View All Orders
                  </Link>
                </div>
              </CustomerAlert>
            )}
          </div>

          <CustomerAlert variant="success">
            Your documents are encrypted and isolated per print session.
          </CustomerAlert>
        </CustomerCard>
      </div>
    </div>
  );
};

export default CustomerDashboardPage;