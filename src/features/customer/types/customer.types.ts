export type SessionMode = "GUEST" | "AUTHENTICATED";

export type PrintColorMode = "B_AND_W" | "COLOR";
export type PaperSize = "A4" | "A3" | "A5" | "LEGAL";
export type PrintSide = "SINGLE_SIDED" | "DOUBLE_SIDED";
export type BindingType =
  | "NONE"
  | "STAPLED"
  | "SPIRAL"
  | "SOFTBOUND"
  | "HARDBOUND";

export type PaymentMethod = "RAZORPAY" | "PAY_AT_SHOP";

export interface PublicShopProfile {
  shopCode: string;
  shopName: string;
  acceptingOrders: boolean;
  fullAddress: string;
  landmark: string | null;
  colorPrices: Partial<Record<PrintColorMode, number>>;
  sizeMultipliers: Partial<Record<PaperSize, number>>;
  sideMultipliers: Partial<Record<PrintSide, number>>;
  bindingPrices: Partial<Record<BindingType, number>>;
}

export interface StudioCropBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface StudioCropPoint {
  x: number;
  y: number;
}

export interface SavedStudioPhotoItem {
  id: string;
  originalSrc: string;
  processedSrc: string;
  name: string;
  naturalWidth: number;
  naturalHeight: number;
  bwFilter: boolean;
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
  cropMode?: "BOX" | "PERSPECTIVE";
  cropBox?: StudioCropBox;
  cropCorners?: [
    StudioCropPoint,
    StudioCropPoint,
    StudioCropPoint,
    StudioCropPoint,
  ];
  rotationDeg?: 0 | 90 | 180 | 270;
}

export interface SavedStudioPage {
  id: string;
  documentType:
    | "CUSTOM_FREE"
    | "FULL_PAGE"
    | "ID_CARD_DUAL"
    | "ID_CARD_SINGLE"
    | "GRID_2_PER_PAGE"
    | "GRID_4_PER_PAGE";
  items: SavedStudioPhotoItem[];
}

export interface SavedPhotoStudioState {
  documentTitle: string;
  pages: SavedStudioPage[];
}

export interface StagedCartItem {
  id: string;
  sourceType: "PDF" | "PHOTO_LAYOUT";
  fileName: string;
  originalPdfBytes?: ArrayBuffer;
  photoStudioState?: SavedPhotoStudioState;
  finalPdfBlob: Blob;
  pageCount: number;
  fileSizeBytes: number;
  colorMode: PrintColorMode;
  paperSize: PaperSize;
  printSide: PrintSide;
  bindingType: BindingType;
  copies: number;
  isEdited: boolean;
}

export interface CloudinarySignatureResponse {
  uploadSessionToken: string;
  folder: string;
  sessionExpiresAt: string;
  signature: string;
  timestamp: number;
  apiKey: string;
  cloudName: string;
}

export interface CartItemRequestPayload {
  publicId: string;
  fileName: string;
  colorMode: PrintColorMode;
  paperSize: PaperSize;
  printSide: PrintSide;
  bindingType: BindingType;
  copies: number;
}

export interface CreateDraftOrderPayload {
  shopCode: string;
  customerEmail?: string;
  uploadSessionToken: string;
  orderCategory?: "PRINTING";
  items: CartItemRequestPayload[];
}

export interface DraftJobSummary {
  jobId: string;
  fileName: string;
  verifiedPages: number;
  copies: number;
  colorMode: PrintColorMode;
  paperSize: PaperSize;
  printSide: PrintSide;
  bindingType: BindingType;
  jobCost: number;
}

export interface DraftOrderResponse {
  orderId: string;
  orderCode: string;
  shopCode: string;
  status: string;
  subTotal: number;
  totalAmount: number;
  currency: string;
  items: DraftJobSummary[];
}

export interface AppliedCouponInfo {
  code: string;
  discountType?: "PERCENT" | "FLAT";
  discountValue?: number;
  discountAmount: number;
  description?: string;
}

export interface VerifiedBillSummary {
  orderId?: string;
  orderCode: string;
  shopCode: string;
  subtotalAmount: number;
  discountAmount: number;
  payableAmount: number;
  coupon?: AppliedCouponInfo | null;
  status: string;
}

export interface PaymentOrderInitResponse {
  orderId: string;
  orderCode: string;
  orderStatus: string;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  subTotal: number;
  discountAmount: number;
  finalPayableAmount: number;
  currency: string;
  gatewayOrderId: string | null;
  transactionId?: string | null;
  customerAccessKey?: string | null;
  fulfillmentMode?: string | null;
  manualReviewReason?: string | null;
  razorpayKeyId?: string;
  amountPaise?: number;
  customerEmail?: string;
}
export interface PaymentOrderInitResponse {
  orderId: string;
  orderCode: string;
  orderStatus: string;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  subTotal: number;
  discountAmount: number;
  finalPayableAmount: number;
  currency: string;
  gatewayOrderId: string | null;
  transactionId?: string | null;
  customerAccessKey?: string | null;
  fulfillmentMode?: string | null;
  manualReviewReason?: string | null;
  appliedCouponCode?: string | null;
  verifiedAt?: string;
  razorpayKeyId?: string;
  amountPaise?: number;
  customerEmail?: string;
}