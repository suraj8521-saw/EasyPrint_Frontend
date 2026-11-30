import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  FileSliders,
  RotateCw,
  SlidersHorizontal,
} from "lucide-react";
import PageLoader from "../../../../shared/loaders/PageLoader";
import {
  buildEditedPdfBlob,
  getCachedPdfProxy,
  parsePageRangeInput,
  renderHdPdfPageToCanvas,
  streamPdfThumbnails,
  type EditablePageConfig,
} from "../../utils/pdfUtils";
import { CUSTOMER_THEME } from "../../styles/customerTheme";
import {
  CustomerAlert,
  CustomerButton,
  CustomerInput,
  CustomerModalShell,
} from "../ui";

interface PdfEditorModalProps {
  fileName: string;
  originalPdfBytes: ArrayBuffer;
  colorMode?: string;
  paperSize?: string;
  printSide?: string;
  initialTab?: "EDIT" | "PREVIEW";
  readOnlyPreview?: boolean;
  onApply: (editedBlob: Blob, newPageCount: number) => void;
  onClose: () => void;
}

interface HdPreviewPageProps {
  pdfBytes: ArrayBuffer;
  originalIndex: number;
  rotation: 0 | 90 | 180 | 270;
  displayPageNum: number;
  totalSelected: number;
  isBlackAndWhite: boolean;
  paperSize?: string;
}

function getPaperFrameClass(paperSize?: string): string {
  switch (paperSize) {
    case "A3":
      return "aspect-[297/420] max-w-3xl";
    case "LETTER":
      return "aspect-[85/110] max-w-2xl";
    case "LEGAL":
      return "aspect-[85/140] max-w-2xl";
    case "A4":
    default:
      return "aspect-[210/297] max-w-2xl";
  }
}

const HdPreviewPage = ({
  pdfBytes,
  originalIndex,
  rotation,
  displayPageNum,
  totalSelected,
  isBlackAndWhite,
  paperSize,
}: HdPreviewPageProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isRendered, setIsRendered] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let cancelled = false;
    setIsRendered(false);

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          observer.disconnect();
          if (canvasRef.current && !cancelled) {
            renderHdPdfPageToCanvas(
              pdfBytes,
              originalIndex,
              rotation,
              canvasRef.current
            ).then(() => {
              if (!cancelled) setIsRendered(true);
            });
          }
        }
      },
      { rootMargin: "400px 0px" }
    );

    observer.observe(el);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [pdfBytes, originalIndex, rotation]);

  const frameClass = getPaperFrameClass(paperSize);

  return (
    <div
      ref={containerRef}
      className={`mx-auto w-full overflow-hidden rounded-2xl border border-slate-300/90 bg-white shadow-lg dark:border-slate-700 ${frameClass}`}
    >
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-100/90 px-4 py-2 text-xs font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
        <span>
          Page {displayPageNum} of {totalSelected}
        </span>
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
          {paperSize || "A4"} • Source Pg #{originalIndex + 1}
          {rotation > 0 ? ` • Rotated ${rotation}°` : ""}
          {isBlackAndWhite ? " • B&W" : " • Color"}
        </span>
      </div>

      <div className="relative flex h-[calc(100%-37px)] min-h-[300px] w-full items-center justify-center bg-white p-2">
        {!isRendered && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/90 dark:bg-slate-900/90">
            <PageLoader
              title="Rendering HD Page..."
              subtitle="Drawing high-resolution print preview."
            />
          </div>
        )}
        <canvas
          ref={canvasRef}
          className={`block max-h-full max-w-full object-contain transition-[filter] duration-150 ${
            isBlackAndWhite ? "grayscale contrast-105" : ""
          }`}
        />
      </div>
    </div>
  );
};

const PdfEditorModal = ({
  fileName,
  originalPdfBytes,
  colorMode,
  paperSize,
  printSide,
  initialTab = "EDIT",
  readOnlyPreview = false,
  onApply,
  onClose,
}: PdfEditorModalProps) => {
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});
  const [pages, setPages] = useState<EditablePageConfig[]>([]);
  const [isInitializingPdf, setIsInitializingPdf] = useState(true);
  const [rangeText, setRangeText] = useState("");
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"EDIT" | "PREVIEW">(
    readOnlyPreview ? "PREVIEW" : initialTab
  );
  const [isApplying, setIsApplying] = useState(false);

  const isBlackAndWhite = Boolean(colorMode && colorMode !== "COLOR");

  useEffect(() => {
    const signal = { cancelled: false };
    setIsInitializingPdf(true);

    const init = async () => {
      try {
        const pdf = await getCachedPdfProxy(originalPdfBytes);
        if (signal.cancelled) return;

        setPages(
          Array.from({ length: pdf.numPages }, (_, idx) => ({
            originalIndex: idx,
            selected: true,
            rotation: 0,
          }))
        );
        setIsInitializingPdf(false);

        if (!readOnlyPreview) {
          await streamPdfThumbnails(
            originalPdfBytes,
            (pageIndex, dataUrl) => {
              setThumbnails((prev) => ({ ...prev, [pageIndex]: dataUrl }));
            },
            signal,
            80
          );
        }
      } catch {
        if (!signal.cancelled) {
          setIsInitializingPdf(false);
        }
      }
    };

    init();
    return () => {
      signal.cancelled = true;
    };
  }, [originalPdfBytes, readOnlyPreview]);

  const handleApplyRangeFilter = () => {
    setRangeError(null);
    const parsed = parsePageRangeInput(rangeText, pages.length);
    if (!parsed) {
      setRangeError(
        `Enter valid page numbers between 1 and ${pages.length} (e.g., 1-3, 5).`
      );
      return;
    }
    setPages((prev) =>
      prev.map((p) => ({
        ...p,
        selected: parsed.has(p.originalIndex),
      }))
    );
  };

  const areAllSelected = pages.length > 0 && pages.every((p) => p.selected);

  const handleToggleSelectAll = () => {
    setRangeError(null);
    const nextSelected = !areAllSelected;
    setPages((prev) => prev.map((p) => ({ ...p, selected: nextSelected })));
  };

  const togglePage = (idx: number) => {
    setPages((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, selected: !p.selected } : p))
    );
  };

  const rotatePage = (idx: number) => {
    setPages((prev) =>
      prev.map((p, i) =>
        i === idx
          ? { ...p, rotation: ((p.rotation + 90) % 360) as 0 | 90 | 180 | 270 }
          : p
      )
    );
  };

  const movePage = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= pages.length) return;
    setPages((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleConfirmApply = async () => {
    setRangeError(null);
    setIsApplying(true);
    try {
      const { blob, pageCount } = await buildEditedPdfBlob(
        originalPdfBytes,
        pages
      );
      onApply(blob, pageCount);
    } catch (err) {
      setRangeError(
        err instanceof Error ? err.message : "Failed to apply PDF edits."
      );
    } finally {
      setIsApplying(false);
    }
  };

  const selectedPages = pages.filter((p) => p.selected);

  return (
    <CustomerModalShell
      headerVariant="clean"
      maxWidthClass="max-w-5xl"
      heightClass="h-[94vh]"
      title={readOnlyPreview ? "Document Print Preview" : "Edit & Preview PDF"}
      subtitle={`${fileName} • ${selectedPages.length} of ${pages.length} page(s) • ${
        paperSize || "A4"
      } • ${isBlackAndWhite ? "Black & White" : "Color"}${
        printSide ? ` • ${printSide.replace("_", " ")}` : ""
      }`}
      badgeIcon={
        <div className={CUSTOMER_THEME.iconBoxes.purple}>
          <FileSliders className="h-5 w-5" />
        </div>
      }
      onClose={onClose}
      footer={
        readOnlyPreview ? (
          <>
            <span className="text-xs font-medium text-slate-500">
              Review all pages before continuing to checkout
            </span>
            <CustomerButton variant="primary" size="sm" onClick={onClose}>
              Done Previewing
            </CustomerButton>
          </>
        ) : (
          <>
            <CustomerButton variant="outline" size="sm" onClick={onClose}>
              Cancel
            </CustomerButton>

            <div className="flex items-center gap-2.5">
              {activeTab === "EDIT" ? (
                <CustomerButton
                  variant="softPurple"
                  size="sm"
                  disabled={selectedPages.length === 0}
                  onClick={() => setActiveTab("PREVIEW")}
                  leftIcon={<Eye className="h-4 w-4" />}
                >
                  Full Preview
                </CustomerButton>
              ) : (
                <CustomerButton
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab("EDIT")}
                >
                  Back to Edit
                </CustomerButton>
              )}

              <CustomerButton
                variant="primary"
                size="sm"
                isLoading={isApplying}
                disabled={selectedPages.length === 0}
                onClick={handleConfirmApply}
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
              >
                Apply Edited PDF ({selectedPages.length} pg)
              </CustomerButton>
            </div>
          </>
        )
      }
    >
      <div className="flex h-full flex-col">
        {!readOnlyPreview && (
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-2.5 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex gap-2">
              <CustomerButton
                variant={activeTab === "EDIT" ? "primary" : "outline"}
                size="sm"
                onClick={() => setActiveTab("EDIT")}
                leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
              >
                1. Select & Arrange Pages
              </CustomerButton>

              <CustomerButton
                variant={activeTab === "PREVIEW" ? "primary" : "outline"}
                size="sm"
                disabled={selectedPages.length === 0}
                onClick={() => setActiveTab("PREVIEW")}
                leftIcon={<Eye className="h-3.5 w-3.5" />}
              >
                2. Full Document Preview ({selectedPages.length})
              </CustomerButton>
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto bg-slate-100/70 p-4 dark:bg-slate-950/60 sm:p-6">
          {isInitializingPdf ? (
            <div className="flex h-full min-h-[300px] items-center justify-center">
              <PageLoader
                title="Loading PDF Pages..."
                subtitle="Preparing document pages for preview."
              />
            </div>
          ) : activeTab === "EDIT" && !readOnlyPreview ? (
            <div className="space-y-4">
              <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
                <CustomerInput
                  type="text"
                  value={rangeText}
                  onChange={(e) => {
                    setRangeText(e.target.value);
                    setRangeError(null);
                  }}
                  placeholder={`Custom range e.g. 1-3, 5 (max ${pages.length})`}
                  className="py-2 text-xs"
                />
                <div className="flex shrink-0 flex-wrap gap-2">
                  <CustomerButton
                    variant="dark"
                    size="sm"
                    onClick={handleApplyRangeFilter}
                  >
                    Apply Range
                  </CustomerButton>
                  <CustomerButton
                    variant={areAllSelected ? "softPurple" : "outline"}
                    size="sm"
                    disabled={pages.length === 0}
                    onClick={handleToggleSelectAll}
                  >
                    {areAllSelected ? "Deselect All" : "Select All"}
                  </CustomerButton>
                </div>
              </div>

              {rangeError && (
                <CustomerAlert variant="error">{rangeError}</CustomerAlert>
              )}

              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
                {pages.map((pageCfg, idx) => {
                  const thumbSrc = thumbnails[pageCfg.originalIndex];
                  return (
                    <div
                      key={`${pageCfg.originalIndex}-${idx}`}
                      className={`group relative flex flex-col rounded-2xl border-2 bg-white p-2.5 transition dark:bg-slate-900 ${
                        pageCfg.selected
                          ? "border-purple-600 shadow-sm dark:border-purple-500"
                          : "border-slate-200 opacity-55 dark:border-slate-800"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => togglePage(idx)}
                        className="relative flex aspect-[3/4] w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl bg-slate-50 dark:bg-slate-950"
                      >
                        {thumbSrc ? (
                          <img
                            src={thumbSrc}
                            alt={`Page ${pageCfg.originalIndex + 1}`}
                            style={{
                              transform: `rotate(${pageCfg.rotation}deg)`,
                            }}
                            className={`max-h-full max-w-full object-contain transition-transform duration-150 ${
                              isBlackAndWhite ? "grayscale contrast-105" : ""
                            }`}
                          />
                        ) : (
                          <span className="text-xs font-bold text-slate-400">
                            Page {pageCfg.originalIndex + 1}
                          </span>
                        )}

                        <span
                          className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                            pageCfg.selected
                              ? "bg-purple-700 text-white"
                              : "bg-slate-300 text-slate-700"
                          }`}
                        >
                          {pageCfg.selected ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            pageCfg.originalIndex + 1
                          )}
                        </span>
                      </button>

                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-700 dark:text-slate-300">
                          Pg {pageCfg.originalIndex + 1}
                        </span>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => movePage(idx, -1)}
                            disabled={idx === 0}
                            title="Move Left"
                            className="cursor-pointer rounded-lg p-1 text-slate-600 hover:bg-slate-200 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-700"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => rotatePage(idx)}
                            title="Rotate 90°"
                            className="cursor-pointer rounded-lg p-1 text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-700"
                          >
                            <RotateCw className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => movePage(idx, 1)}
                            disabled={idx === pages.length - 1}
                            title="Move Right"
                            className="cursor-pointer rounded-lg p-1 text-slate-600 hover:bg-slate-200 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-slate-700"
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="mx-auto max-w-3xl">
                <CustomerAlert variant="success">
                  Inspecting <strong>{selectedPages.length} page(s)</strong> on{" "}
                  <strong>{paperSize || "A4"}</strong> in{" "}
                  <strong>{isBlackAndWhite ? "Black & White" : "Color"}</strong>{" "}
                  preview.
                </CustomerAlert>
              </div>

              {selectedPages.map((pageCfg, idx) => (
                <HdPreviewPage
                  key={`${pageCfg.originalIndex}-${pageCfg.rotation}-${paperSize || "A4"}-${idx}`}
                  pdfBytes={originalPdfBytes}
                  originalIndex={pageCfg.originalIndex}
                  rotation={pageCfg.rotation}
                  displayPageNum={idx + 1}
                  totalSelected={selectedPages.length}
                  isBlackAndWhite={isBlackAndWhite}
                  paperSize={paperSize}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </CustomerModalShell>
  );
};

export default PdfEditorModal;