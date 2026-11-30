import axiosInstance from "../../../services/axiosInstance";
import {
  createCheckoutPaymentApi,
  createDraftOrderApi,
  generateCloudinaryUploadSignature,
  getOrCreateDeviceId,
  uploadPdfBlobToCloudinary,
  validateCouponApi,
  verifyCheckoutPaymentApi,
} from "../api/customerCheckoutApi";
import { fetchPublicShopProfile } from "../api/customerDiscoveryApi";
import type {
  CartItemRequestPayload,
  CreateDraftOrderPayload,
  DraftOrderResponse,
  PaymentOrderInitResponse,
  PublicShopProfile,
  StagedCartItem,
  VerifiedBillSummary,
} from "../types/customer.types";

export interface TrackOrderParams {
  orderCode: string;
  accessKey: string;
}

export interface TrackedOrderStatus {
  orderCode: string;
  shopName: string;
  status: string;
  totalAmount: number;
  createdAt?: string;
}

export const GUEST_FALLBACK_EMAIL = "guest@easyprint.local";

export const customerService = {
  verifyShop(shopCode: string): Promise<PublicShopProfile> {
    return fetchPublicShopProfile(shopCode);
  },

  async submitPrintBatch(params: {
    shopCode: string;
    items: StagedCartItem[];
    customerEmail?: string;
    existingSessionToken?: string | null;
    onProgress?: (message: string) => void;
  }): Promise<{ draft: DraftOrderResponse; uploadSessionToken: string }> {
    const {
      shopCode,
      items,
      customerEmail,
      existingSessionToken,
      onProgress,
    } = params;

    let currentSessionToken = existingSessionToken ?? null;
    const uploadedItems: CartItemRequestPayload[] = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      onProgress?.(
        `Uploading document ${i + 1} of ${items.length}: ${item.fileName}...`
      );

      const sig = await generateCloudinaryUploadSignature(currentSessionToken);
      currentSessionToken = sig.uploadSessionToken;

      const publicId = await uploadPdfBlobToCloudinary(
        item.finalPdfBlob,
        item.fileName,
        sig
      );

      uploadedItems.push({
        publicId,
        fileName: item.fileName,
        colorMode: item.colorMode,
        paperSize: item.paperSize,
        printSide: item.printSide,
        bindingType: item.bindingType,
        copies: item.copies,
      });
    }

    if (!currentSessionToken) {
      throw new Error("Missing upload session token.");
    }

    onProgress?.("Verifying documents & calculating exact bill...");

    const resolvedEmail = customerEmail?.trim() || GUEST_FALLBACK_EMAIL;

    const payload: CreateDraftOrderPayload = {
      shopCode,
      customerEmail: resolvedEmail,
      uploadSessionToken: currentSessionToken,
      orderCategory: "PRINTING",
      items: uploadedItems,
    };

    const draft = await createDraftOrderApi(payload);
    return { draft, uploadSessionToken: currentSessionToken };
  },

  async trackOrderByKey({
    orderCode,
    accessKey,
  }: TrackOrderParams): Promise<TrackedOrderStatus> {
    const cleanCode = orderCode.trim().toUpperCase();
    const cleanKey = accessKey.trim().toUpperCase();

    const response = await axiosInstance.get<{
      success: boolean;
      message?: string;
      data: TrackedOrderStatus;
    }>(`/public/orders/track/${encodeURIComponent(cleanCode)}`, {
      params: { accessKey: cleanKey },
      headers: { "X-Device-Id": getOrCreateDeviceId() },
    });

    if (!response.data?.success || !response.data?.data) {
      throw new Error(
        response.data?.message || "Unable to fetch order status."
      );
    }

    return response.data.data;
  },

  applyOrderCoupon(params: {
    shopCode: string;
    orderId: string;
    orderCode: string;
    uploadSessionToken: string;
    couponCode: string;
    subTotal: number;
  }): Promise<VerifiedBillSummary> {
    return validateCouponApi(params);
  },

  removeOrderCoupon(params: {
    shopCode: string;
    orderId: string;
    orderCode: string;
    subTotal: number;
  }): Promise<VerifiedBillSummary> {
    return Promise.resolve({
      orderId: params.orderId,
      orderCode: params.orderCode,
      shopCode: params.shopCode,
      subtotalAmount: params.subTotal,
      discountAmount: 0,
      payableAmount: params.subTotal,
      coupon: null,
      status: "DRAFT",
    });
  },

  createPaymentOrder(params: {
    uploadSessionToken: string;
    orderId: string;
    orderCode: string;
    couponCode?: string;
    customerEmail?: string;
  }): Promise<PaymentOrderInitResponse> {
    return createCheckoutPaymentApi({
      ...params,
      customerEmail: params.customerEmail?.trim() || GUEST_FALLBACK_EMAIL,
      paymentMethod: "RAZORPAY",
    });
  },

  async verifyRazorpayPayment(params: {
    orderId: string;
    orderCode: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }): Promise<PaymentOrderInitResponse> {
    return verifyCheckoutPaymentApi(params);
  },

  async confirmZeroOrOfflineOrder(params: {
    orderId: string;
    orderCode: string;
  }): Promise<PaymentOrderInitResponse> {
    return verifyCheckoutPaymentApi({
      orderId: params.orderId,
      orderCode: params.orderCode,
      offlineOrZero: true,
    });
  },
};