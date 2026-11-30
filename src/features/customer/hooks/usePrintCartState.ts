import { useEffect, useRef, useState, type ChangeEvent } from "react";
import type {
  PublicShopProfile,
  SavedPhotoStudioState,
  StagedCartItem,
} from "../types/customer.types";
import { estimateItemCost, getDefaultPrintOptions } from "../utils/pricingUtils";
import { getPdfPageCount } from "../utils/pdfUtils";
import { loadStagedQueue, saveStagedQueue } from "../utils/queueStorage";

export const MAX_CART_ITEMS = 10;

export function sanitizeOptionsForItem(
  item: StagedCartItem,
  shop: PublicShopProfile
): StagedCartItem {
  let nextSide = item.printSide;
  let nextBinding = item.bindingType;

  const sideConfigured = shop.sideMultipliers?.[nextSide] !== undefined;
  const sideValidForPages =
    nextSide === "SINGLE_SIDED" || item.pageCount >= 2;
  if (!sideConfigured || !sideValidForPages) {
    nextSide =
      shop.sideMultipliers?.["SINGLE_SIDED"] !== undefined
        ? "SINGLE_SIDED"
        : ((Object.keys(shop.sideMultipliers || {})[0] ||
            item.printSide) as StagedCartItem["printSide"]);
  }

  const bindingConfigured = shop.bindingPrices?.[nextBinding] !== undefined;
  const bindingValidForPages = nextBinding === "NONE" || item.pageCount >= 2;
  if (!bindingConfigured || !bindingValidForPages) {
    nextBinding =
      shop.bindingPrices?.["NONE"] !== undefined
        ? "NONE"
        : ((Object.keys(shop.bindingPrices || {})[0] ||
            item.bindingType) as StagedCartItem["bindingType"]);
  }

  return {
    ...item,
    printSide: nextSide,
    bindingType: nextBinding,
  };
}

interface UsePrintCartStateParams {
  shop: PublicShopProfile;
  onBeforeQueueMutation: () => void;
  onQueueError: (message: string) => void;
}

export function usePrintCartState({
  shop,
  onBeforeQueueMutation,
  onQueueError,
}: UsePrintCartStateParams) {
  const [items, setItems] = useState<StagedCartItem[]>([]);
  const [hasHydratedQueue, setHasHydratedQueue] = useState(false);
  const [isReadingPdf, setIsReadingPdf] = useState(false);
  const [editingPhotoItemId, setEditingPhotoItemId] = useState<string | null>(
    null
  );
  const [isPhotoStudioOpen, setIsPhotoStudioOpen] = useState(false);

  const itemsRef = useRef<StagedCartItem[]>([]);
  itemsRef.current = items;

  const editingPhotoItem =
    items.find((item) => item.id === editingPhotoItemId) || null;

  useEffect(() => {
    let cancelled = false;
    setHasHydratedQueue(false);

    loadStagedQueue(shop.shopCode).then((savedItems) => {
      if (cancelled) return;
      if (savedItems.length > 0) {
        setItems(savedItems.map((it) => sanitizeOptionsForItem(it, shop)));
      } else {
        setItems([]);
      }
      setHasHydratedQueue(true);
    });

    return () => {
      cancelled = true;
    };
  }, [shop]);

  useEffect(() => {
    if (!hasHydratedQueue) return;
    void saveStagedQueue(shop.shopCode, items);
  }, [shop.shopCode, items, hasHydratedQueue]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden" && hasHydratedQueue) {
        void saveStagedQueue(shop.shopCode, itemsRef.current);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [shop.shopCode, hasHydratedQueue]);

  const handleSelectPdfFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0) return;

    onBeforeQueueMutation();
    setIsReadingPdf(true);

    if (items.length + selectedFiles.length > MAX_CART_ITEMS) {
      onQueueError(
        `Maximum ${MAX_CART_ITEMS} documents allowed per print order.`
      );
      setIsReadingPdf(false);
      e.target.value = "";
      return;
    }

    const defaults = getDefaultPrintOptions(shop);

    try {
      const stagedAdditions: StagedCartItem[] = [];
      for (const file of selectedFiles) {
        if (
          file.type !== "application/pdf" &&
          !file.name.toLowerCase().endsWith(".pdf")
        ) {
          throw new Error(
            `"${file.name}" is not a PDF. Use Photo Studio for images.`
          );
        }
        const arrayBuffer = await file.arrayBuffer();
        const pageCount = await getPdfPageCount(arrayBuffer);

        const baseItem: StagedCartItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          sourceType: "PDF",
          fileName: file.name,
          originalPdfBytes: arrayBuffer,
          finalPdfBlob: new Blob([arrayBuffer], { type: "application/pdf" }),
          pageCount,
          fileSizeBytes: file.size,
          ...defaults,
          copies: 1,
          isEdited: false,
        };

        stagedAdditions.push(sanitizeOptionsForItem(baseItem, shop));
      }

      setItems((prev) => [...prev, ...stagedAdditions]);
    } catch (err) {
      onQueueError(
        err instanceof Error ? err.message : "Failed to read selected PDF."
      );
    } finally {
      setIsReadingPdf(false);
      e.target.value = "";
    }
  };

  const handleApplyPdfEdits = (
    itemId: string,
    editedBlob: Blob,
    newPageCount: number
  ) => {
    onBeforeQueueMutation();
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? sanitizeOptionsForItem(
              {
                ...item,
                finalPdfBlob: editedBlob,
                pageCount: newPageCount,
                fileSizeBytes: editedBlob.size,
                isEdited: true,
              },
              shop
            )
          : item
      )
    );
  };

  const openNewPhotoStudio = () => {
    setEditingPhotoItemId(null);
    setIsPhotoStudioOpen(true);
  };

  const openEditPhotoStudio = (itemId: string) => {
    setEditingPhotoItemId(itemId);
    setIsPhotoStudioOpen(true);
  };

  const closePhotoStudio = () => {
    setIsPhotoStudioOpen(false);
    setEditingPhotoItemId(null);
  };

  const handleSavePhotoPdfItem = (
    pdfBlob: Blob,
    fileName: string,
    pageCount: number,
    studioState: SavedPhotoStudioState
  ) => {
    onBeforeQueueMutation();

    if (editingPhotoItemId) {
      setItems((prev) =>
        prev.map((item) =>
          item.id === editingPhotoItemId
            ? sanitizeOptionsForItem(
                {
                  ...item,
                  fileName,
                  finalPdfBlob: pdfBlob,
                  pageCount,
                  fileSizeBytes: pdfBlob.size,
                  photoStudioState: studioState,
                  isEdited: true,
                },
                shop
              )
            : item
        )
      );
      closePhotoStudio();
      return;
    }

    if (items.length >= MAX_CART_ITEMS) {
      onQueueError(`Maximum ${MAX_CART_ITEMS} documents allowed per order.`);
      closePhotoStudio();
      return;
    }

    const defaults = getDefaultPrintOptions(shop);
    const newPhotoItem = sanitizeOptionsForItem(
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        sourceType: "PHOTO_LAYOUT",
        fileName,
        photoStudioState: studioState,
        finalPdfBlob: pdfBlob,
        pageCount,
        fileSizeBytes: pdfBlob.size,
        ...defaults,
        copies: 1,
        isEdited: true,
      },
      shop
    );

    setItems((prev) => [...prev, newPhotoItem]);
    closePhotoStudio();
  };

  const updateItemOption = <K extends keyof StagedCartItem>(
    itemId: string,
    field: K,
    value: StagedCartItem[K]
  ) => {
    onBeforeQueueMutation();
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        return sanitizeOptionsForItem({ ...item, [field]: value }, shop);
      })
    );
  };

  const removeItem = (itemId: string) => {
    onBeforeQueueMutation();
    setItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const clearItemsAfterOrder = () => {
    setItems([]);
  };

  const estimatedTotal = items.reduce(
    (sum, item) => sum + estimateItemCost(item, shop),
    0
  );

  return {
    items,
    isReadingPdf,
    estimatedTotal,
    isPhotoStudioOpen,
    editingPhotoItem,
    handleSelectPdfFiles,
    handleApplyPdfEdits,
    openNewPhotoStudio,
    openEditPhotoStudio,
    closePhotoStudio,
    handleSavePhotoPdfItem,
    updateItemOption,
    removeItem,
    clearItemsAfterOrder,
  };
}