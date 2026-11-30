import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  LogIn,
  MapPin,
  RefreshCw,
} from "lucide-react";

import { useAuthSession } from "../../auth/api/authQueries";
import { customerService } from "../services/customerService";
import { CUSTOMER_THEME } from "../styles/customerTheme";
import {
  CustomerAlert,
  CustomerBadge,
  CustomerButton,
  CustomerCard,
} from "../components/ui";
import ShopConfirmationModal from "../components/access/ShopConfirmationModal";
import PrintCartWorkspace from "../components/workspace/PrintCartWorkspace";
import type { PublicShopProfile, SessionMode } from "../types/customer.types";

const getConfirmedStorageKey = (code: string) =>
  `easyprint_confirmed_shop_${code}`;

const readConfirmedShop = (code: string): boolean => {
  if (!code) return false;
  try {
    return sessionStorage.getItem(getConfirmedStorageKey(code)) === "1";
  } catch {
    return false;
  }
};

const writeConfirmedShop = (code: string, confirmed: boolean) => {
  if (!code) return;
  try {
    if (confirmed) {
      sessionStorage.setItem(getConfirmedStorageKey(code), "1");
    } else {
      sessionStorage.removeItem(getConfirmedStorageKey(code));
    }
  } catch {
    // Ignore storage errors
  }
};

const ShopScanLandingPage = () => {
  const { shopCode = "" } = useParams<{ shopCode: string }>();
  const navigate = useNavigate();
  const location = useLocation();

  const { user, isAuthenticated, isCheckingAuth } = useAuthSession();
  const hasInitialAuthResolvedRef = useRef(false);

  if (!isCheckingAuth) {
    hasInitialAuthResolvedRef.current = true;
  }

  const normalizedShopCode = shopCode.trim().toUpperCase();

  const [loadedForCode, setLoadedForCode] = useState<string | null>(null);
  const [shop, setShop] = useState<PublicShopProfile | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmedForCode, setConfirmedForCode] = useState<string | null>(
    () => (readConfirmedShop(normalizedShopCode) ? normalizedShopCode : null)
  );

  useEffect(() => {
    if (!normalizedShopCode) return;
    if (readConfirmedShop(normalizedShopCode)) {
      setConfirmedForCode(normalizedShopCode);
    }
  }, [normalizedShopCode]);

  const isLoadingShop =
    Boolean(normalizedShopCode) &&
    loadedForCode !== normalizedShopCode &&
    shop === null;
  const isBlockingInitialAuth =
    isCheckingAuth && !hasInitialAuthResolvedRef.current;
  const isConfirmed =
    Boolean(normalizedShopCode) && confirmedForCode === normalizedShopCode;
  const sessionMode: SessionMode =
    isAuthenticated && user ? "AUTHENTICATED" : "GUEST";

  useEffect(() => {
    if (!normalizedShopCode) return;

    let isMounted = true;

    customerService
      .verifyShop(normalizedShopCode)
      .then((profile) => {
        if (!isMounted) return;
        setShop(profile);
        setErrorMessage(null);
        setLoadedForCode(normalizedShopCode);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        const backendMsg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string })?.message ||
            "This QR code is invalid or the shop is currently unavailable."
          : "Unable to verify shop right now. Please try again.";
        setShop((prev) => prev ?? null);
        setErrorMessage(backendMsg);
        setLoadedForCode(normalizedShopCode);
      });

    return () => {
      isMounted = false;
    };
  }, [normalizedShopCode]);

  const handleConfirmContinue = () => {
    writeConfirmedShop(normalizedShopCode, true);
    setConfirmedForCode(normalizedShopCode);
  };

  const handleReopenShopInfo = () => {
    writeConfirmedShop(normalizedShopCode, false);
    setConfirmedForCode(null);
  };

  const handleLoginRedirect = () => {
    navigate("/auth/login", {
      state: { from: location },
    });
  };

  const handleCancelScan = () => {
    if (isAuthenticated && user?.role === "CUSTOMER") {
      navigate("/customer/scan", { replace: true });
    } else {
      navigate("/", { replace: true });
    }
  };

  if (!normalizedShopCode) {
    return (
      <div className="mx-auto flex min-h-[75vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <CustomerCard className="border-red-200/80 p-8 shadow-xl dark:border-red-900/50">
          <div className={`mx-auto ${CUSTOMER_THEME.iconBoxes.red}`}>
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white">
            Invalid QR Link
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Missing Shop Code in the scanned QR link.
          </p>
          <CustomerButton
            className="mt-6"
            size="md"
            onClick={handleCancelScan}
            leftIcon={<ArrowLeft className="h-4 w-4" />}
          >
            {isAuthenticated ? "Back to Scanner" : "Go to Home"}
          </CustomerButton>
        </CustomerCard>
      </div>
    );
  }

  if (isLoadingShop || isBlockingInitialAuth) {
    return (
      <div className="flex min-h-[75vh] flex-col items-center justify-center gap-3 px-4">
        <div className="h-11 w-11 animate-spin rounded-full border-4 border-purple-600 border-t-transparent" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Verifying EasyPrint Shop QR...
        </p>
      </div>
    );
  }

  if (!shop && errorMessage) {
    return (
      <div className="mx-auto flex min-h-[75vh] max-w-md flex-col items-center justify-center px-4 text-center">
        <CustomerCard className="border-red-200/80 p-8 shadow-xl dark:border-red-900/50">
          <div className={`mx-auto ${CUSTOMER_THEME.iconBoxes.red}`}>
            <AlertTriangle className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900 dark:text-white">
            Shop Unavailable
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {errorMessage}
          </p>
          <CustomerButton
            className="mt-6"
            size="md"
            onClick={handleCancelScan}
            leftIcon={<ArrowLeft className="h-4 w-4" />}
          >
            {isAuthenticated ? "Back to Scanner" : "Go to Home"}
          </CustomerButton>
        </CustomerCard>
      </div>
    );
  }

  if (!shop) return null;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      {!isConfirmed && (
        <ShopConfirmationModal
          shop={shop}
          isAuthenticated={isAuthenticated}
          userName={user?.name}
          onConfirmContinue={handleConfirmContinue}
          onLoginRedirect={handleLoginRedirect}
          onCancel={handleCancelScan}
        />
      )}

      <CustomerCard className="p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <CustomerBadge
                variant="emerald"
                icon={<BadgeCheck className="h-3.5 w-3.5" />}
              >
                Verified Shop
              </CustomerBadge>
              <CustomerBadge variant="neutral">{shop.shopCode}</CustomerBadge>
              <CustomerBadge variant="purple">
                {sessionMode === "AUTHENTICATED"
                  ? `Signed in: ${user?.name || "Customer"}`
                  : "Guest Mode"}
              </CustomerBadge>
            </div>

            <h1 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
              {shop.shopName}
            </h1>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
              <MapPin className="h-4 w-4 shrink-0 text-purple-600" />
              {shop.landmark ? `${shop.landmark} • ` : ""}
              {shop.fullAddress}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isAuthenticated && (
              <CustomerButton
                variant="softPurple"
                size="sm"
                onClick={handleLoginRedirect}
                leftIcon={<LogIn className="h-3.5 w-3.5" />}
              >
                Login
              </CustomerButton>
            )}
            <CustomerButton
              variant="outline"
              size="sm"
              onClick={handleReopenShopInfo}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Shop Info
            </CustomerButton>
          </div>
        </div>
      </CustomerCard>

      <CustomerCard className="mt-6 p-5 sm:p-6">
        {!shop.acceptingOrders && (
          <CustomerAlert variant="warning" className="mb-5">
            This shop has temporarily paused new print orders. You can still
            prepare and edit your files locally, and submit once the shop
            reopens.
          </CustomerAlert>
        )}

        <PrintCartWorkspace
          shop={shop}
          sessionMode={sessionMode}
          userEmail={user?.email}
        />

        <div className="mt-6 border-t border-slate-200/70 pt-4 dark:border-slate-800">
          <CustomerAlert
            variant="success"
            className="justify-center border-none bg-transparent p-0 text-slate-500 dark:bg-transparent dark:text-slate-400"
          >
            Edits are processed locally on your device and uploaded securely
            only when you click Continue.
          </CustomerAlert>
        </div>
      </CustomerCard>
    </div>
  );
};

export default ShopScanLandingPage;