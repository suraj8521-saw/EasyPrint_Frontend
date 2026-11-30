import { lazy, Suspense } from "react";
import type {
  SavedPhotoStudioState,
  StagedCartItem,
} from "../../types/customer.types";
import PageLoader from "../../../../shared/loaders/PageLoader";

const PdfEditorModal = lazy(() => import("./PdfEditorModal"));
const PhotoLayoutStudioModal = lazy(() => import("./PhotoLayoutStudioModal"));

export interface PreviewTarget {
  fileName: string;
  bytes: ArrayBuffer;
  colorMode: StagedCartItem["colorMode"];
  paperSize: StagedCartItem["paperSize"];
  printSide: StagedCartItem["printSide"];
}

interface PrintWorkspaceModalsProps {
  isPreparingPreview: boolean;
  editingPdfItem: StagedCartItem | null;
  previewingTarget: PreviewTarget | null;
  isPhotoStudioOpen: boolean;
  editingPhotoItem: StagedCartItem | null;
  onApplyPdfEdits: (itemId: string, blob: Blob, pageCount: number) => void;
  onClosePdfEditor: () => void;
  onClosePreview: () => void;
  onSavePhotoPdfItem: (
    pdfBlob: Blob,
    fileName: string,
    pageCount: number,
    studioState: SavedPhotoStudioState
  ) => void;
  onClosePhotoStudio: () => void;
}

const PrintWorkspaceModals = ({
  isPreparingPreview,
  editingPdfItem,
  previewingTarget,
  isPhotoStudioOpen,
  editingPhotoItem,
  onApplyPdfEdits,
  onClosePdfEditor,
  onClosePreview,
  onSavePhotoPdfItem,
  onClosePhotoStudio,
}: PrintWorkspaceModalsProps) => (
  <Suspense
    fallback={
      <PageLoader
        title="Opening Viewer..."
        subtitle="Loading preview and editing tools."
      />
    }
  >
    {isPreparingPreview && (
      <PageLoader
        title="Preparing Preview..."
        subtitle="Reading large file data for high-resolution display."
      />
    )}

    {editingPdfItem && editingPdfItem.originalPdfBytes && (
      <PdfEditorModal
        fileName={editingPdfItem.fileName}
        originalPdfBytes={editingPdfItem.originalPdfBytes}
        colorMode={editingPdfItem.colorMode}
        paperSize={editingPdfItem.paperSize}
        printSide={editingPdfItem.printSide}
        initialTab="EDIT"
        onApply={(blob, pageCount) =>
          onApplyPdfEdits(editingPdfItem.id, blob, pageCount)
        }
        onClose={onClosePdfEditor}
      />
    )}

    {previewingTarget && (
      <PdfEditorModal
        fileName={previewingTarget.fileName}
        originalPdfBytes={previewingTarget.bytes}
        colorMode={previewingTarget.colorMode}
        paperSize={previewingTarget.paperSize}
        printSide={previewingTarget.printSide}
        initialTab="PREVIEW"
        readOnlyPreview
        onApply={onClosePreview}
        onClose={onClosePreview}
      />
    )}

    {isPhotoStudioOpen && (
      <PhotoLayoutStudioModal
        initialState={editingPhotoItem?.photoStudioState}
        onApply={onSavePhotoPdfItem}
        onClose={onClosePhotoStudio}
      />
    )}
  </Suspense>
);

export default PrintWorkspaceModals;