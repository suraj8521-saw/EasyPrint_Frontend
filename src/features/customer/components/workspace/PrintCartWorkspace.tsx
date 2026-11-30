import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  CreditCard,
  FileUp,
  ImagePlus,
  Loader2,
  Mail,
  Plus,
  Sparkles,
} from "lucide-react";
import type {
  PublicShopProfile,
  SessionMode,
  StagedCartItem,
} from "../../types/customer.types";
import { scrollToCustomerTop } from "../../utils/scrollUtils";
import { GUEST_FALLBACK_EMAIL } from "../../services/customerService";
import { CUSTOMER_THEME } from "../../styles/customerTheme";
import { MAX_CART_ITEMS, usePrintCartState } from "../../hooks/usePrintCartState";
import { useCheckoutFlow } from "../../hooks/useCheckoutFlow";
import { CustomerAlert, CustomerButton } from "../ui";
import CheckoutPageView from "./CheckoutPageView";
import PaymentReceiptView from "./PaymentReceiptView";
import PrintQueueItemCard from "./PrintQueueItemCard";
import PrintWorkspaceModals, { type PreviewTarget } from "./PrintWorkspaceModals";

interface PrintCartWorkspaceProps {
  shop: PublicShopProfile;
  sessionMode: SessionMode;
  userEmail?: string;
  onRequireLogin?: (pendingCouponCode: string) => void;
}

const PrintCartWorkspace = ({
  shop,
  sessionMode,
  userEmail,
  onRequireLogin,
}: PrintCartWorkspaceProps) => {
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const workspaceTopRef = useRef<HTMLDivElement | null>(null);

  const [isPreparingPreview, setIsPreparingPreview] = useState(false);
  const [editingPdfItemId, setEditingPdfItemId] = useState<string | null>(null);
  const [previewingTarget, setPreviewingTarget] = useState<PreviewTarget | null>(
    null
  );

  const checkout = useCheckoutFlow({
    shop,
    userEmail,
    onRequireLogin,
    onOrderCompleted: () => cart.clearItemsAfterOrder(),
  });

  const cart = usePrintCartState({
    shop,
    onBeforeQueueMutation: checkout.invalidateDraftOnQueueChange,
    onQueueError: checkout.setWorkspaceError,
  });

  useEffect(() => {
    scrollToCustomerTop(workspaceTopRef.current);
  }, [shop.shopCode, checkout.viewMode]);

  const handleOpenPreview = async (item: StagedCartItem) => {
    checkout.setWorkspaceError(null);
    setIsPreparingPreview(true);
    try {
      const bytes = await item.finalPdfBlob.arrayBuffer();
      setPreviewingTarget({
        fileName: item.fileName,
        bytes,
        colorMode: item.colorMode,
        paperSize: item.paperSize,
        printSide: item.printSide,
      });
    } catch {
      checkout.setWorkspaceError("Unable to open document preview.");
    } finally {
      setIsPreparingPreview(false);
    }
  };

  if (
    checkout.viewMode === "RECEIPT" &&
    checkout.completedReceipt &&
    checkout.draftOrder
  ) {
    return (
      <div ref={workspaceTopRef} className="scroll-mt-20">
        <PaymentReceiptView
          shop={shop}
          sessionMode={sessionMode}
          draftOrder={checkout.draftOrder}
          receipt={checkout.completedReceipt}
          userEmail={checkout.resolvedCustomerEmail}
          onStartNewOrder={checkout.handleStartNewOrder}
        />
      </div>
    );
  }

  if (checkout.viewMode === "CHECKOUT" && checkout.draftOrder) {
    return (
      <div ref={workspaceTopRef} className="scroll-mt-20 space-y-4">
        {checkout.workspaceError && (
          <CustomerAlert variant="error">
            {checkout.workspaceError}
          </CustomerAlert>
        )}
        <CheckoutPageView
          shop={shop}
          sessionMode={sessionMode}
          draftOrder={checkout.draftOrder}
          userEmail={checkout.resolvedCustomerEmail}
          initialCouponCode={checkout.pendingCouponCode}
          onBackToQueue={checkout.handleBackToQueue}
          onApplyCoupon={checkout.handleApplyCoupon}
          onRemoveCoupon={checkout.handleRemoveCoupon}
          onProceedToPayment={checkout.handleProceedToPayment}
          onRequireLogin={checkout.handleRequireLoginForCoupon}
        />
      </div>
    );
  }

  const controlsDisabled = checkout.isUploadingBatch || cart.isReadingPdf;

  return (
    <div ref={workspaceTopRef} className="scroll-mt-20 space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => pdfInputRef.current?.click()}
          disabled={controlsDisabled || cart.items.length >= MAX_CART_ITEMS}
          className="group flex cursor-pointer items-center justify-between rounded-2xl border-2 border-purple-200 bg-purple-50/60 p-4 text-left transition hover:border-purple-600 hover:bg-purple-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-purple-500"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-purple-700 text-white shadow-md shadow-purple-700/20">
              {cart.isReadingPdf ? (
                <Loader2 className="h-6 w-6 animate-spin" />
              ) : (
                <FileUp className="h-6 w-6" />
              )}
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                {cart.isReadingPdf ? "Reading PDF..." : "Select PDF Document(s)"}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Upload PDFs & customize page range, rotation, or order
              </p>
            </div>
          </div>
          <Plus className="h-5 w-5 text-purple-700 transition-transform group-hover:scale-110 dark:text-purple-400" />
        </button>

        <input
          ref={pdfInputRef}
          type="file"
          accept=".pdf,application/pdf"
          multiple
          onChange={cart.handleSelectPdfFiles}
          className="hidden"
        />

        <button
          type="button"
          onClick={cart.openNewPhotoStudio}
          disabled={
            checkout.isUploadingBatch || cart.items.length >= MAX_CART_ITEMS
          }
          className="group flex cursor-pointer items-center justify-between rounded-2xl border-2 border-indigo-200 bg-indigo-50/60 p-4 text-left transition hover:border-indigo-600 hover:bg-indigo-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:hover:border-indigo-500"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-600/20">
              <ImagePlus className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-slate-900 dark:text-white">
                Upload Photos / ID Cards
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Multi-photo or ID card layout on A4 sheet
              </p>
            </div>
          </div>
          <CreditCard className="h-5 w-5 text-indigo-600 transition-transform group-hover:scale-110 dark:text-indigo-400" />
        </button>
      </div>

      {checkout.workspaceError && (
        <CustomerAlert variant="error">
          {checkout.workspaceError}
        </CustomerAlert>
      )}

      {cart.items.length > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Print Queue ({cart.items.length}/{MAX_CART_ITEMS})
            </h3>
            <span className="text-xs font-medium text-slate-500">
              Saved locally until you click Continue
            </span>
          </div>

          {cart.items.map((item) => (
            <PrintQueueItemCard
              key={item.id}
              item={item}
              shop={shop}
              disabled={checkout.isUploadingBatch}
              isPreparingPreview={isPreparingPreview}
              onPreview={handleOpenPreview}
              onEditPdf={setEditingPdfItemId}
              onEditPhotoSheet={cart.openEditPhotoStudio}
              onRemove={cart.removeItem}
              onUpdateOption={cart.updateItemOption}
            />
          ))}

          {!userEmail?.trim() && (
            <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-900">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                <Mail className="h-3.5 w-3.5 text-purple-600" />
                <span>Guest Email for Order Receipt & Updates (Optional)</span>
              </label>
              <input
                type="email"
                value={checkout.guestEmail}
                disabled={checkout.isUploadingBatch}
                onChange={(e) => checkout.setGuestEmail(e.target.value)}
                placeholder={`Leave blank to continue as ${GUEST_FALLBACK_EMAIL}`}
                className={CUSTOMER_THEME.inputs.select}
              />
            </div>
          )}

          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-purple-200 bg-purple-50/70 p-4 dark:border-purple-900/50 dark:bg-purple-950/30 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Estimated Subtotal ({cart.items.length} file
                {cart.items.length === 1 ? "" : "s"})
              </p>
              <p className="text-2xl font-black text-slate-900 dark:text-white">
                ₹{cart.estimatedTotal.toFixed(2)}
              </p>
            </div>

            <CustomerButton
              variant="primary"
              size="lg"
              isLoading={checkout.isUploadingBatch}
              disabled={!shop.acceptingOrders}
              onClick={() => void checkout.handleContinueBatchUpload(cart.items)}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {checkout.isUploadingBatch
                ? checkout.uploadProgressText || "Uploading..."
                : "Continue & Verify Bill"}
            </CustomerButton>
          </div>
        </div>
      ) : (
        <div className={`p-8 text-center ${CUSTOMER_THEME.surfaces.dropzone}`}>
          <Sparkles className="mx-auto h-8 w-8 text-purple-600" />
          <p className="mt-2 text-sm font-bold text-slate-800 dark:text-slate-200">
            Select PDFs or Photos above to begin
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Unsupported paper sizes or bindings for {shop.shopName} are
            automatically disabled.
          </p>
        </div>
      )}

      <PrintWorkspaceModals
        isPreparingPreview={isPreparingPreview}
        editingPdfItem={
          cart.items.find((item) => item.id === editingPdfItemId) || null
        }
        previewingTarget={previewingTarget}
        isPhotoStudioOpen={cart.isPhotoStudioOpen}
        editingPhotoItem={cart.editingPhotoItem}
        onApplyPdfEdits={cart.handleApplyPdfEdits}
        onClosePdfEditor={() => setEditingPdfItemId(null)}
        onClosePreview={() => setPreviewingTarget(null)}
        onSavePhotoPdfItem={cart.handleSavePhotoPdfItem}
        onClosePhotoStudio={cart.closePhotoStudio}
      />
    </div>
  );
};

export default PrintCartWorkspace;