import axios from "axios";
import axiosInstance from "../../../services/axiosInstance";
import type {
  CloudinarySignatureResponse,
  CreateDraftOrderPayload,
  DraftOrderResponse,
  PaymentMethod,
  PaymentOrderInitResponse,
  VerifiedBillSummary,
} from "../types/customer.types";

interface BackendApiEnvelope<T = unknown> {
  success?: boolean;
  message?: string;
  data?: T;
  timestamp?: string;
}

const DEVICE_ID_STORAGE_KEY = "easyprint_device_id";

export class CouponUnauthorizedError extends Error {
  readonly status: 401 | 403;

  constructor(status: 401 | 403, message: string) {
    super(message);
    this.name = "CouponUnauthorizedError";
    this.status = status;
  }
}

export function extractApiErrorMessage(
  err: unknown,
  fallbackMessage: string
): string {
  if (axios.isAxiosError<BackendApiEnvelope>(err)) {
    const serverMsg = err.response?.data?.message;
    if (typeof serverMsg === "string" && serverMsg.trim().length > 0) {
      return serverMsg.trim();
    }
    if (err.response?.status === 401 || err.response?.status === 403) {
      return "Please sign in with your customer account to continue.";
    }
  }
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message.trim();
  }
  return fallbackMessage;
}

export const getOrCreateDeviceId = (): string => {
  try {
    let deviceId = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (!deviceId) {
      deviceId =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `ep-dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, deviceId);
    }
    return deviceId;
  } catch {
    return "ep-fallback-device";
  }
};

export const generateCloudinaryUploadSignature = async (
  existingSessionToken?: string | null
): Promise<CloudinarySignatureResponse> => {
  const headers: Record<string, string> = {
    "X-Device-Id": getOrCreateDeviceId(),
  };

  if (existingSessionToken) {
    headers["X-Upload-Session"] = existingSessionToken;
  }

  try {
    const response = await axiosInstance.get<
      BackendApiEnvelope<CloudinarySignatureResponse>
    >("/customer/documents/generate-signature", { headers });

    if (!response.data?.success || !response.data?.data) {
      throw new Error(
        response.data?.message || "Failed to generate upload signature."
      );
    }

    return response.data.data;
  } catch (err) {
    throw new Error(
      extractApiErrorMessage(err, "Failed to generate upload signature.")
    );
  }
};

export const uploadPdfBlobToCloudinary = async (
  pdfBlob: Blob,
  fileName: string,
  sigData: CloudinarySignatureResponse
): Promise<string> => {
  const formData = new FormData();
  const safeFileName = fileName.toLowerCase().endsWith(".pdf")
    ? fileName
    : `${fileName}.pdf`;

  formData.append("file", pdfBlob, safeFileName);
  formData.append("api_key", sigData.apiKey);
  formData.append("timestamp", String(sigData.timestamp));
  formData.append("signature", sigData.signature);
  formData.append("folder", sigData.folder);
  formData.append("upload_preset", "easyprint_secure_raw");

  const cloudinaryUrl = `https://api.cloudinary.com/v1_1/${sigData.cloudName}/auto/upload`;

  try {
    const response = await axios.post<{ public_id?: string }>(
      cloudinaryUrl,
      formData
    );

    if (!response.data?.public_id) {
      throw new Error(
        `Cloudinary did not return a publicId for ${safeFileName}.`
      );
    }

    return response.data.public_id;
  } catch (err) {
    throw new Error(
      extractApiErrorMessage(
        err,
        `Failed to upload ${safeFileName} to cloud storage.`
      )
    );
  }
};

export const createDraftOrderApi = async (
  payload: CreateDraftOrderPayload
): Promise<DraftOrderResponse> => {
  const headers: Record<string, string> = {
    "X-Device-Id": getOrCreateDeviceId(),
  };

  if (payload.uploadSessionToken) {
    headers["X-Upload-Session"] = payload.uploadSessionToken;
  }

  try {
    const response = await axiosInstance.post<
      BackendApiEnvelope<DraftOrderResponse>
    >("/customer/checkout/draft", payload, { headers });

    if (!response.data?.success || !response.data?.data) {
      throw new Error(
        response.data?.message || "Failed to create draft order summary."
      );
    }

    return response.data.data;
  } catch (err) {
    throw new Error(
      extractApiErrorMessage(err, "Failed to create draft order summary.")
    );
  }
};

export const validateCouponApi = async (params: {
  shopCode: string;
  orderId: string;
  orderCode: string;
  uploadSessionToken: string;
  couponCode: string;
  subTotal: number;
}): Promise<VerifiedBillSummary> => {
  const cleanCode = params.couponCode.trim().toUpperCase();

  try {
    const response = await axiosInstance.post<
      BackendApiEnvelope<Record<string, unknown>>
    >(
      "/customer/checkout/validate-coupon",
      {
        orderId: params.orderId,
        uploadSessionToken: params.uploadSessionToken,
        couponCode: cleanCode,
      },
      {
        headers: {
          "X-Device-Id": getOrCreateDeviceId(),
          "X-Upload-Session": params.uploadSessionToken,
        },
      }
    );

    if (response.data?.success === false) {
      throw new Error(response.data?.message || "Invalid coupon code.");
    }

    const raw = (response.data?.data ?? response.data ?? {}) as Record<
      string,
      unknown
    >;
    const subtotalAmount =
      Number(raw.subtotalAmount ?? raw.subTotal ?? params.subTotal) || 0;
    const discountAmount = Number(raw.discountAmount ?? 0) || 0;
    const payableAmount =
      Number(
        raw.payableAmount ??
          raw.finalPayableAmount ??
          Math.max(0, subtotalAmount - discountAmount)
      ) || 0;

    return {
      orderId: String(raw.orderId ?? params.orderId),
      orderCode: String(raw.orderCode ?? params.orderCode),
      shopCode: String(raw.shopCode ?? params.shopCode),
      subtotalAmount,
      discountAmount,
      payableAmount,
      coupon: {
        code: String(raw.couponCode ?? raw.code ?? cleanCode),
        discountAmount,
        description:
          typeof response.data?.message === "string"
            ? response.data.message
            : undefined,
      },
      status: String(raw.orderStatus ?? raw.status ?? "DRAFT"),
    };
  } catch (err) {
    if (axios.isAxiosError<BackendApiEnvelope>(err)) {
      const status = err.response?.status;
      const serverMsg = err.response?.data?.message?.trim() || "";
      if (
        status === 401 ||
        status === 403 ||
        serverMsg.toLowerCase().includes("refresh token")
      ) {
        throw new CouponUnauthorizedError(
          status === 403 ? 403 : 401,
          "Please log in to your customer account to apply coupon codes."
        );
      }
    }

    if (
      err instanceof Error &&
      err.message.toLowerCase().includes("refresh token")
    ) {
      throw new CouponUnauthorizedError(
        401,
        "Please log in to your customer account to apply coupon codes."
      );
    }

    throw new Error(extractApiErrorMessage(err, "Invalid coupon code."));
  }
};

export const createCheckoutPaymentApi = async (params: {
  uploadSessionToken: string;
  orderId: string;
  orderCode: string;
  paymentMethod?: PaymentMethod;
  couponCode?: string;
  customerEmail?: string;
}): Promise<PaymentOrderInitResponse> => {
  try {
    const response = await axiosInstance.post<
      BackendApiEnvelope<PaymentOrderInitResponse>
    >(
      "/customer/checkout/pay",
      {
        uploadSessionToken: params.uploadSessionToken,
        orderId: params.orderId,
        orderCode: params.orderCode,
        paymentMethod: params.paymentMethod ?? "RAZORPAY",
        couponCode: params.couponCode ?? "",
        ...(params.customerEmail?.trim()
          ? { customerEmail: params.customerEmail.trim() }
          : {}),
      },
      {
        headers: {
          "X-Device-Id": getOrCreateDeviceId(),
          "X-Upload-Session": params.uploadSessionToken,
        },
      }
    );

    if (!response.data?.success || !response.data?.data) {
      throw new Error(
        response.data?.message || "Failed to initiate payment order."
      );
    }

    return response.data.data;
  } catch (err) {
    throw new Error(
      extractApiErrorMessage(err, "Failed to initiate payment order.")
    );
  }
};

export const verifyCheckoutPaymentApi = async (params: {
  orderId: string;
  orderCode: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  offlineOrZero?: boolean;
}): Promise<PaymentOrderInitResponse> => {
  try {
    const response = await axiosInstance.post<
      BackendApiEnvelope<PaymentOrderInitResponse>
    >("/customer/checkout/verify", params, {
      headers: { "X-Device-Id": getOrCreateDeviceId() },
    });

    if (response.data?.success === false || !response.data?.data) {
      throw new Error(response.data?.message || "Payment verification failed.");
    }

    return {
      ...response.data.data,
      verifiedAt: response.data.timestamp,
    };
  } catch (err) {
    throw new Error(
      extractApiErrorMessage(err, "Payment verification failed.")
    );
  }
};