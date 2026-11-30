import { useEffect, useState } from "react";
import type {
  DraftOrderResponse,
  PaymentOrderInitResponse,
  PublicShopProfile,
  StagedCartItem,
  VerifiedBillSummary,
} from "../types/customer.types";
import { clearStagedQueue } from "../utils/queueStorage";
import {
  clearCheckoutReturnState,
  loadCheckoutReturnState,
  saveCheckoutReturnState,
} from "../utils/checkoutReturnStorage";
import {
  customerService,
  GUEST_FALLBACK_EMAIL,
} from "../services/customerService";

export type WorkspaceViewMode = "QUEUE" | "CHECKOUT" | "RECEIPT";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface UseCheckoutFlowParams {
  shop: PublicShopProfile;
  userEmail?: string;
  onRequireLogin?: (pendingCouponCode: string) => void;
  onOrderCompleted: () => void;
}

export function useCheckoutFlow({
  shop,
  userEmail,
  onRequireLogin,
  onOrderCompleted,
}: UseCheckoutFlowParams) {
  const [viewMode, setViewMode] = useState<WorkspaceViewMode>("QUEUE");
  const [guestEmail, setGuestEmail] = useState<string>("");
  const [isUploadingBatch, setIsUploadingBatch] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(
    null
  );
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [draftOrder, setDraftOrder] = useState<DraftOrderResponse | null>(null);
  const [uploadSessionToken, setUploadSessionToken] = useState<string | null>(
    null
  );
  const [pendingCouponCode, setPendingCouponCode] = useState<string>("");
  const [completedReceipt, setCompletedReceipt] =
    useState<PaymentOrderInitResponse | null>(null);

  const resolvedCustomerEmail = (() => {
    const loggedIn = userEmail?.trim();
    if (loggedIn) return loggedIn;

    const typedGuest = guestEmail.trim();
    if (typedGuest && EMAIL_PATTERN.test(typedGuest)) {
      return typedGuest;
    }

    return GUEST_FALLBACK_EMAIL;
  })();

  useEffect(() => {
    setCompletedReceipt(null);
    setWorkspaceError(null);

    const savedReturn = loadCheckoutReturnState(shop.shopCode);
    if (savedReturn?.draftOrder && savedReturn?.uploadSessionToken) {
      setDraftOrder(savedReturn.draftOrder);
      setUploadSessionToken(savedReturn.uploadSessionToken);
      setPendingCouponCode(savedReturn.pendingCouponCode || "");
      setViewMode("CHECKOUT");
    } else {
      setViewMode("QUEUE");
      setDraftOrder(null);
      setPendingCouponCode("");
    }
  }, [shop]);

  const invalidateDraftOnQueueChange = () => {
    setWorkspaceError(null);
    setDraftOrder(null);
    setCompletedReceipt(null);
    clearCheckoutReturnState(shop.shopCode);
  };

  const handleContinueBatchUpload = async (items: StagedCartItem[]) => {
    if (items.length === 0) return;

    const typedGuest = guestEmail.trim();
    if (!userEmail?.trim() && typedGuest && !EMAIL_PATTERN.test(typedGuest)) {
      setWorkspaceError(
        "Please enter a valid email address or leave the guest email field blank."
      );
      return;
    }

    setWorkspaceError(null);
    setCompletedReceipt(null);
    setIsUploadingBatch(true);

    try {
      const result = await customerService.submitPrintBatch({
        shopCode: shop.shopCode,
        items,
        customerEmail: resolvedCustomerEmail,
        existingSessionToken: uploadSessionToken,
        onProgress: setUploadProgressText,
      });

      setUploadSessionToken(result.uploadSessionToken);
      setDraftOrder(result.draft);
      setPendingCouponCode("");
      saveCheckoutReturnState({
        shopCode: shop.shopCode,
        draftOrder: result.draft,
        uploadSessionToken: result.uploadSessionToken,
      });
      setViewMode("CHECKOUT");
      void clearStagedQueue(shop.shopCode);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error
          ? err.message
          : "Upload or price verification failed. Please try again."
      );
    } finally {
      setIsUploadingBatch(false);
      setUploadProgressText(null);
    }
  };

  const handleRequireLoginForCoupon = (code: string) => {
    const returnPath = `${window.location.pathname}${window.location.search}`;
    if (draftOrder && uploadSessionToken) {
      saveCheckoutReturnState({
        shopCode: shop.shopCode,
        draftOrder,
        uploadSessionToken,
        pendingCouponCode: code,
        returnPath,
      });
    }
    if (onRequireLogin) {
      onRequireLogin(code);
      return;
    }
    window.location.assign(
      `/auth/login?redirect=${encodeURIComponent(returnPath)}`
    );
  };

  const handleApplyCoupon = async (
    orderCode: string,
    couponCode: string
  ): Promise<VerifiedBillSummary> => {
    if (!draftOrder || !uploadSessionToken) {
      throw new Error("Missing draft order or upload session token.");
    }
    const updated = await customerService.applyOrderCoupon({
      shopCode: shop.shopCode,
      orderId: draftOrder.orderId,
      orderCode,
      uploadSessionToken,
      couponCode,
      subTotal: Number(draftOrder.totalAmount) || 0,
    });
    setPendingCouponCode("");
    saveCheckoutReturnState({
      shopCode: shop.shopCode,
      draftOrder,
      uploadSessionToken,
      pendingCouponCode: "",
    });
    return updated;
  };

  const handleRemoveCoupon = async (
    orderCode: string
  ): Promise<VerifiedBillSummary> => {
    if (!draftOrder) {
      throw new Error("Draft order not available.");
    }
    return customerService.removeOrderCoupon({
      shopCode: shop.shopCode,
      orderId: draftOrder.orderId,
      orderCode,
      subTotal: Number(draftOrder.totalAmount) || 0,
    });
  };

  const finalizeReceipt = (
    paymentInit: PaymentOrderInitResponse,
    verifiedData: PaymentOrderInitResponse,
    couponCode: string | null
  ) => {
    clearCheckoutReturnState(shop.shopCode);
    setCompletedReceipt({
      ...paymentInit,
      ...verifiedData,
      appliedCouponCode: couponCode,
    });
    setUploadSessionToken(null);
    onOrderCompleted();
    setViewMode("RECEIPT");
  };

  const handleProceedToPayment = async (bill: VerifiedBillSummary) => {
    if (!draftOrder || !uploadSessionToken) {
      throw new Error("Missing draft order or upload session token.");
    }

    const paymentInit = await customerService.createPaymentOrder({
      uploadSessionToken,
      orderId: draftOrder.orderId,
      orderCode: bill.orderCode,
      couponCode: bill.coupon?.code ?? "",
      customerEmail: resolvedCustomerEmail,
    });

    const payableRupees = Number(
      paymentInit.finalPayableAmount ?? bill.payableAmount ?? 0
    );

    if (paymentInit.paymentMethod === "PAY_AT_SHOP" || payableRupees <= 0) {
      const verifiedData = await customerService.confirmZeroOrOfflineOrder({
        orderId: draftOrder.orderId,
        orderCode: bill.orderCode,
      });
      finalizeReceipt(paymentInit, verifiedData, bill.coupon?.code ?? null);
      return;
    }

    const RazorpayConstructor = (
      window as unknown as {
        Razorpay?: new (options: Record<string, unknown>) => {
          open: () => void;
        };
      }
    ).Razorpay;

    if (!RazorpayConstructor) {
      throw new Error(
        "Razorpay checkout script did not load. Check your connection and refresh."
      );
    }

    const rzpKey = (
      paymentInit.razorpayKeyId ||
      import.meta.env.VITE_RAZORPAY_KEY_ID ||
      ""
    ).trim();

    if (!rzpKey) {
      throw new Error(
        "Razorpay Key ID is missing. Set VITE_RAZORPAY_KEY_ID in .env.local."
      );
    }

    if (!paymentInit.gatewayOrderId) {
      throw new Error("Payment gateway did not return a gatewayOrderId.");
    }

    const amountPaise =
      paymentInit.amountPaise ?? Math.round(payableRupees * 100);

    await new Promise<void>((resolve, reject) => {
      const rzp = new RazorpayConstructor({
        key: rzpKey,
        amount: amountPaise,
        currency: paymentInit.currency || "INR",
        name: shop.shopName,
        description: `Print Order ${bill.orderCode}`,
        order_id: paymentInit.gatewayOrderId,
        prefill: {
          email: resolvedCustomerEmail,
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifiedData = await customerService.verifyRazorpayPayment({
              orderId: draftOrder.orderId,
              orderCode: bill.orderCode,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            finalizeReceipt(paymentInit, verifiedData, bill.coupon?.code ?? null);
            resolve();
          } catch (verifyErr) {
            reject(verifyErr);
          }
        },
        modal: {
          ondismiss: () => resolve(),
        },
      });
      rzp.open();
    });
  };

  const handleBackToQueue = () => {
    setWorkspaceError(null);
    setViewMode("QUEUE");
  };

  const handleStartNewOrder = () => {
    setCompletedReceipt(null);
    setDraftOrder(null);
    setPendingCouponCode("");
    setWorkspaceError(null);
    setViewMode("QUEUE");
  };

  return {
    viewMode,
    guestEmail,
    setGuestEmail,
    resolvedCustomerEmail,
    isUploadingBatch,
    uploadProgressText,
    workspaceError,
    setWorkspaceError,
    draftOrder,
    pendingCouponCode,
    completedReceipt,
    invalidateDraftOnQueueChange,
    handleContinueBatchUpload,
    handleRequireLoginForCoupon,
    handleApplyCoupon,
    handleRemoveCoupon,
    handleProceedToPayment,
    handleBackToQueue,
    handleStartNewOrder,
  };
}