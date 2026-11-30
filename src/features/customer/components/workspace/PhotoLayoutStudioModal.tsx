import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Crop,
  Eye,
  FilePlus2,
  ImagePlus,
  LayoutTemplate,
  Lock,
  Maximize2,
  RotateCw,
  ScanLine,
  Trash2,
  Unlock,
} from "lucide-react";
import {
  compileCustomA4PagesToPdfBlob,
  cropImageFreeform,
  perspectiveWarpImage,
  rotateImageDataUrl,
  type A4SheetDraft,
  type NormalizedBox,
  type NormalizedPoint,
  type PhotoLayoutPreset,
} from "../../utils/pdfUtils";
import type { SavedPhotoStudioState } from "../../types/customer.types";
import { CUSTOMER_THEME } from "../../styles/customerTheme";
import {
  CustomerAlert,
  CustomerBadge,
  CustomerButton,
  CustomerModalShell,
} from "../ui";

interface SheetPhotoItem {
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
  cropBox?: NormalizedBox;
  cropCorners?: [
    NormalizedPoint,
    NormalizedPoint,
    NormalizedPoint,
    NormalizedPoint,
  ];
  rotationDeg?: 0 | 90 | 180 | 270;
}

interface StudioPage {
  id: string;
  documentType: PhotoLayoutPreset;
  items: SheetPhotoItem[];
}

interface PhotoLayoutStudioModalProps {
  initialState?: SavedPhotoStudioState;
  onApply: (
    pdfBlob: Blob,
    fileName: string,
    pageCount: number,
    studioState: SavedPhotoStudioState
  ) => void;
  onClose: () => void;
}

const DOCUMENT_TYPE_OPTIONS: {
  id: PhotoLayoutPreset;
  label: string;
}[] = [
  { id: "CUSTOM_FREE", label: "Left / Right Free A4 Sheet" },
  { id: "FULL_PAGE", label: "Full Page / Whole Photo" },
  { id: "ID_CARD_DUAL", label: "ID Card (Left + Right)" },
  { id: "ID_CARD_SINGLE", label: "Single ID Card (PAN)" },
  { id: "GRID_2_PER_PAGE", label: "2 Photos (Left & Right)" },
  { id: "GRID_4_PER_PAGE", label: "4 Photos (2×2 Grid)" },
];

const A4_RATIO = 210 / 297;

const DEFAULT_CROP_BOX: NormalizedBox = {
  x: 0.05,
  y: 0.05,
  width: 0.9,
  height: 0.9,
};

const DEFAULT_CROP_CORNERS: [
  NormalizedPoint,
  NormalizedPoint,
  NormalizedPoint,
  NormalizedPoint,
] = [
  { x: 0.12, y: 0.08 },
  { x: 0.88, y: 0.08 },
  { x: 0.94, y: 0.92 },
  { x: 0.06, y: 0.92 },
];

function createBlankPage(
  docType: PhotoLayoutPreset = "CUSTOM_FREE"
): StudioPage {
  return {
    id: `page-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    documentType: docType,
    items: [],
  };
}

function getDefaultPlacementForNewItem(
  index: number,
  docType: PhotoLayoutPreset,
  natW: number,
  natH: number
): { xPct: number; yPct: number; widthPct: number; heightPct: number } {
  const imgAspect = natW / Math.max(natH, 1);

  if (docType === "FULL_PAGE") {
    const margin = 4;
    const maxW = 100 - margin * 2;
    const maxH = 100 - margin * 2;
    let w = maxW;
    let h = (w * A4_RATIO) / imgAspect;
    if (h > maxH) {
      h = maxH;
      w = (h * imgAspect) / A4_RATIO;
    }
    return {
      xPct: (100 - w) / 2,
      yPct: (100 - h) / 2,
      widthPct: w,
      heightPct: h,
    };
  }

  if (docType === "ID_CARD_DUAL" || docType === "ID_CARD_SINGLE") {
    const halfIndex = docType === "ID_CARD_SINGLE" ? 0 : index % 2;
    const halfLeft = halfIndex === 0 ? 4 : 52;
    const halfWidth = 44;
    const w = halfWidth;
    const h = Math.min(34, (w * A4_RATIO) / imgAspect);
    return {
      xPct: halfLeft,
      yPct: 24 + (36 - h) / 2,
      widthPct: w,
      heightPct: h,
    };
  }

  if (docType === "GRID_4_PER_PAGE") {
    const w = 42;
    const h = 38;
    const col = index % 2;
    const row = Math.floor(index / 2) % 2;
    return {
      xPct: 6 + col * 46,
      yPct: 8 + row * 44,
      widthPct: w,
      heightPct: h,
    };
  }

  const isRightHalf = index % 2 === 1;
  const halfLeft = isRightHalf ? 52 : 4;
  const halfWidth = 44;
  const maxHeight = 56;

  let w = halfWidth;
  let h = (w * A4_RATIO) / imgAspect;
  if (h > maxHeight) {
    h = maxHeight;
    w = Math.min(halfWidth, (h * imgAspect) / A4_RATIO);
  }

  const centeredX = halfLeft + (halfWidth - w) / 2;
  const centeredY = 20 + (maxHeight - h) / 2;

  return {
    xPct: centeredX,
    yPct: centeredY,
    widthPct: w,
    heightPct: h,
  };
}

function applyPresetLayoutToItems(
  items: SheetPhotoItem[],
  docType: PhotoLayoutPreset
): SheetPhotoItem[] {
  return items.map((item, idx) => ({
    ...item,
    ...getDefaultPlacementForNewItem(
      idx,
      docType,
      item.naturalWidth,
      item.naturalHeight
    ),
  }));
}

interface CropAndAdjustmentsResult {
  dataUrl: string;
  width: number;
  height: number;
  bwFilter: boolean;
  widthPct: number;
  heightPct: number;
  xPct: number;
  yPct: number;
  cropMode: "BOX" | "PERSPECTIVE";
  cropBox: NormalizedBox;
  cropCorners: [
    NormalizedPoint,
    NormalizedPoint,
    NormalizedPoint,
    NormalizedPoint,
  ];
  rotationDeg: 0 | 90 | 180 | 270;
}

interface QueuePhotoRef {
  pageIndex: number;
  item: SheetPhotoItem;
}

interface AdvancedCropDialogProps {
  allItems: QueuePhotoRef[];
  activeIndex: number;
  onSelectIndex: (nextIndex: number) => void;
  onSaveItem: (
    pageIndex: number,
    itemId: string,
    result: CropAndAdjustmentsResult
  ) => void;
  onRemoveItem: (pageIndex: number, itemId: string) => void;
  onClose: () => void;
}

const AdvancedCropDialog = ({
  allItems,
  activeIndex,
  onSelectIndex,
  onSaveItem,
  onRemoveItem,
  onClose,
}: AdvancedCropDialogProps) => {
  const currentEntry = allItems[activeIndex] || allItems[0];
  const item = currentEntry?.item;
  const pageIndex = currentEntry?.pageIndex ?? 0;

  const [cropMode, setCropMode] = useState<"BOX" | "PERSPECTIVE">(
    item?.cropMode ?? "BOX"
  );
  const [rotationDeg, setRotationDeg] = useState<0 | 90 | 180 | 270>(
    item?.rotationDeg ?? 0
  );
  const [workingOriginalSrc, setWorkingOriginalSrc] = useState<string>(
    item?.originalSrc ?? ""
  );
  const [workingWidth, setWorkingWidth] = useState<number>(
    item?.naturalWidth ?? 800
  );
  const [workingHeight, setWorkingHeight] = useState<number>(
    item?.naturalHeight ?? 600
  );
  const [lockAspect, setLockAspect] = useState<boolean>(true);
  const [widthPct, setWidthPct] = useState<number>(item?.widthPct ?? 40);
  const [heightPct, setHeightPct] = useState<number>(item?.heightPct ?? 40);
  const [xPct, setXPct] = useState<number>(item?.xPct ?? 4);
  const [yPct, setYPct] = useState<number>(item?.yPct ?? 20);
  const [isProcessing, setIsProcessing] = useState(false);

  const [box, setBox] = useState<NormalizedBox>(
    item?.cropBox ?? DEFAULT_CROP_BOX
  );

  const [corners, setCorners] = useState<
    [NormalizedPoint, NormalizedPoint, NormalizedPoint, NormalizedPoint]
  >(item?.cropCorners ?? DEFAULT_CROP_CORNERS);

  useEffect(() => {
    if (!item) return;
    setCropMode(item.cropMode ?? "BOX");
    setRotationDeg(item.rotationDeg ?? 0);
    setWorkingOriginalSrc(item.originalSrc);
    setWorkingWidth(item.naturalWidth);
    setWorkingHeight(item.naturalHeight);
    setWidthPct(item.widthPct);
    setHeightPct(item.heightPct);
    setXPct(item.xPct);
    setYPct(item.yPct);
    setBox(item.cropBox ?? DEFAULT_CROP_BOX);
    setCorners(item.cropCorners ?? DEFAULT_CROP_CORNERS);
  }, [item]);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<
    | { type: "CORNER"; index: 0 | 1 | 2 | 3 }
    | {
        type: "BOX";
        handle: "MOVE" | "NW" | "NE" | "SE" | "SW";
        startX: number;
        startY: number;
        origBox: NormalizedBox;
      }
    | null
  >(null);

  if (!item) return null;

  const hasPrev = activeIndex > 0;
  const hasNext = activeIndex < allItems.length - 1;

  const getPointerNorm = (e: ReactPointerEvent<HTMLElement>): NormalizedPoint => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const pt = getPointerNorm(e);

    if (drag.type === "CORNER") {
      setCorners((prev) => {
        const next = [...prev] as [
          NormalizedPoint,
          NormalizedPoint,
          NormalizedPoint,
          NormalizedPoint,
        ];
        next[drag.index] = pt;
        return next;
      });
      return;
    }

    const dx = pt.x - drag.startX;
    const dy = pt.y - drag.startY;
    const b = drag.origBox;
    const minSize = 0.08;

    if (drag.handle === "MOVE") {
      setBox({
        ...b,
        x: Math.max(0, Math.min(1 - b.width, b.x + dx)),
        y: Math.max(0, Math.min(1 - b.height, b.y + dy)),
      });
    } else if (drag.handle === "SE") {
      setBox({
        ...b,
        width: Math.max(minSize, Math.min(1 - b.x, b.width + dx)),
        height: Math.max(minSize, Math.min(1 - b.y, b.height + dy)),
      });
    } else if (drag.handle === "NW") {
      const nextX = Math.max(0, Math.min(b.x + b.width - minSize, b.x + dx));
      const nextY = Math.max(0, Math.min(b.y + b.height - minSize, b.y + dy));
      setBox({
        x: nextX,
        y: nextY,
        width: b.x + b.width - nextX,
        height: b.y + b.height - nextY,
      });
    } else if (drag.handle === "NE") {
      const nextY = Math.max(0, Math.min(b.y + b.height - minSize, b.y + dy));
      setBox({
        x: b.x,
        y: nextY,
        width: Math.max(minSize, Math.min(1 - b.x, b.width + dx)),
        height: b.y + b.height - nextY,
      });
    } else if (drag.handle === "SW") {
      const nextX = Math.max(0, Math.min(b.x + b.width - minSize, b.x + dx));
      setBox({
        x: nextX,
        y: b.y,
        width: b.x + b.width - nextX,
        height: Math.max(minSize, Math.min(1 - b.y, b.height + dy)),
      });
    }
  };

  const applyAspectPresetToBox = (targetAspect: number | "FULL") => {
    setCropMode("BOX");
    if (targetAspect === "FULL") {
      setBox({ x: 0, y: 0, width: 1, height: 1 });
      return;
    }
    const imgAspect = workingWidth / Math.max(workingHeight, 1);
    let w = 0.86;
    let h = (w * imgAspect) / targetAspect;
    if (h > 0.86) {
      h = 0.86;
      w = (h * targetAspect) / imgAspect;
    }
    setBox({
      x: (1 - w) / 2,
      y: (1 - h) / 2,
      width: w,
      height: h,
    });
  };

  const handleRotate90 = async () => {
    const rotated = await rotateImageDataUrl(workingOriginalSrc, 90);
    const nextW = rotated.width;
    const nextH = rotated.height;
    const imgAspect = nextW / Math.max(nextH, 1);
    const scaledH = Math.max(8, Math.min(92, (widthPct * A4_RATIO) / imgAspect));

    setRotationDeg((prev) => ((prev + 90) % 360) as 0 | 90 | 180 | 270);
    setWorkingOriginalSrc(rotated.dataUrl);
    setWorkingWidth(nextW);
    setWorkingHeight(nextH);
    setHeightPct(scaledH);
    setYPct((prevY) => Math.max(0, Math.min(prevY, 100 - scaledH)));
  };

  const handleScaleDimension = (
    dimension: "widthPct" | "heightPct",
    rawValue: number
  ) => {
    const clamped = Math.max(10, Math.min(96, rawValue));
    const imgAspect = workingWidth / Math.max(workingHeight, 1);

    if (dimension === "widthPct") {
      const nextH = lockAspect
        ? Math.max(8, Math.min(92, (clamped * A4_RATIO) / imgAspect))
        : heightPct;
      setWidthPct(clamped);
      setHeightPct(nextH);
      setXPct((prevX) => Math.max(0, Math.min(prevX, 100 - clamped)));
      setYPct((prevY) => Math.max(0, Math.min(prevY, 100 - nextH)));
    } else {
      const nextW = lockAspect
        ? Math.max(10, Math.min(92, (clamped * imgAspect) / A4_RATIO))
        : widthPct;
      setHeightPct(clamped);
      setWidthPct(nextW);
      setXPct((prevX) => Math.max(0, Math.min(prevX, 100 - nextW)));
      setYPct((prevY) => Math.max(0, Math.min(prevY, 100 - clamped)));
    }
  };

  const applyCurrentChanges = async (): Promise<CropAndAdjustmentsResult> => {
    const result =
      cropMode === "PERSPECTIVE"
        ? await perspectiveWarpImage(workingOriginalSrc, corners, false)
        : await cropImageFreeform(workingOriginalSrc, box, false);

    const imgAspect = result.width / Math.max(result.height, 1);
    const clampedW = Math.max(10, Math.min(96, widthPct));
    const nextH = lockAspect
      ? Math.max(8, Math.min(92, (clampedW * A4_RATIO) / imgAspect))
      : Math.max(8, Math.min(92, heightPct));
    const clampedX = Math.max(0, Math.min(100 - clampedW, xPct));
    const clampedY = Math.max(0, Math.min(100 - nextH, yPct));

    return {
      dataUrl: result.dataUrl,
      width: result.width,
      height: result.height,
      bwFilter: false,
      widthPct: clampedW,
      heightPct: nextH,
      xPct: clampedX,
      yPct: clampedY,
      cropMode,
      cropBox: box,
      cropCorners: corners,
      rotationDeg,
    };
  };

  const handleConfirmCrop = async () => {
    setIsProcessing(true);
    try {
      const computed = await applyCurrentChanges();
      onSaveItem(pageIndex, item.id, computed);
      onClose();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveAndMove = async (direction: -1 | 1) => {
    const targetIdx = activeIndex + direction;
    if (targetIdx < 0 || targetIdx >= allItems.length) return;
    setIsProcessing(true);
    try {
      const computed = await applyCurrentChanges();
      onSaveItem(pageIndex, item.id, computed);
      onSelectIndex(targetIdx);
    } finally {
      setIsProcessing(false);
    }
  };

  const polygonPoints = corners
    .map((c) => `${c.x * 100},${c.y * 100}`)
    .join(" ");

  return (
    <CustomerModalShell
      headerVariant="clean"
      maxWidthClass="max-w-4xl"
      heightClass="h-[94vh]"
      title="Image Crop & Sheet Adjustments"
      subtitle={`Photo ${activeIndex + 1} of ${allItems.length} • Swipe or step left/right to crop all`}
      badgeIcon={
        <div className={CUSTOMER_THEME.iconBoxes.purple}>
          <Crop className="h-5 w-5" />
        </div>
      }
      onClose={onClose}
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <CustomerButton variant="outline" size="sm" onClick={onClose}>
            Cancel
          </CustomerButton>
          <div className="flex flex-wrap items-center gap-2">
            {hasNext && (
              <CustomerButton
                variant="softPurple"
                size="sm"
                isLoading={isProcessing}
                onClick={() => handleSaveAndMove(1)}
                rightIcon={<ChevronRight className="h-4 w-4" />}
              >
                Save & Next Photo
              </CustomerButton>
            )}
            <CustomerButton
              variant="primary"
              size="md"
              isLoading={isProcessing}
              onClick={handleConfirmCrop}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              Apply & Done
            </CustomerButton>
          </div>
        </div>
      }
    >
      <div className="space-y-3 p-3 sm:space-y-4 sm:p-5">
        {allItems.length > 1 && (
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-800/60">
            <button
              type="button"
              disabled={!hasPrev || isProcessing}
              onClick={() => handleSaveAndMove(-1)}
              aria-label="Previous image"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex flex-1 gap-2 overflow-x-auto py-0.5">
              {allItems.map((entry, idx) => {
                const active = idx === activeIndex;
                return (
                  <button
                    key={entry.item.id}
                    type="button"
                    onClick={() => onSelectIndex(idx)}
                    className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1 text-xs font-bold transition ${
                      active
                        ? "border-purple-600 bg-purple-700 text-white shadow-sm"
                        : "border-slate-200 bg-white text-slate-700 hover:border-purple-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    }`}
                  >
                    <img
                      src={entry.item.processedSrc}
                      alt={entry.item.name}
                      className="h-6 w-6 rounded object-cover"
                    />
                    <span>
                      P{entry.pageIndex + 1} • #{idx + 1}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!hasNext || isProcessing}
              onClick={() => handleSaveAndMove(1)}
              aria-label="Next image"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-35 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="space-y-2.5 rounded-2xl border border-purple-200 bg-purple-50/75 p-3 shadow-sm dark:border-purple-900/50 dark:bg-purple-950/25">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
              {item.name}
            </p>
            <CustomerBadge variant="purple">
              {Math.round(widthPct)}% × {Math.round(heightPct)}%
            </CustomerBadge>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <CustomerButton
              variant={cropMode === "BOX" ? "primary" : "outline"}
              size="sm"
              onClick={() => setCropMode("BOX")}
              leftIcon={<Crop className="h-3.5 w-3.5" />}
            >
              Box Crop
            </CustomerButton>

            <CustomerButton
              variant={cropMode === "PERSPECTIVE" ? "indigo" : "outline"}
              size="sm"
              onClick={() => setCropMode("PERSPECTIVE")}
              leftIcon={<ScanLine className="h-3.5 w-3.5" />}
            >
              4-Corner Fix
            </CustomerButton>

            <CustomerButton
              variant="outline"
              size="sm"
              onClick={handleRotate90}
              leftIcon={<RotateCw className="h-3.5 w-3.5" />}
            >
              Rotate
            </CustomerButton>

            <button
              type="button"
              onClick={() => setLockAspect((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-purple-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-purple-800 dark:border-purple-800 dark:bg-slate-900 dark:text-purple-200"
            >
              {lockAspect ? (
                <>
                  <Lock className="h-3 w-3" /> Ratio Locked
                </>
              ) : (
                <>
                  <Unlock className="h-3 w-3" /> Free W/H
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onRemoveItem(pageIndex, item.id)}
              className="ml-auto cursor-pointer rounded-xl border border-red-200 bg-white px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:bg-slate-900 dark:text-red-400"
            >
              Remove
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-t border-purple-200/70 pt-2 dark:border-slate-800">
            <CustomerButton
              variant="outline"
              size="sm"
              onClick={() => applyAspectPresetToBox("FULL")}
              leftIcon={<Maximize2 className="h-3.5 w-3.5" />}
            >
              Whole
            </CustomerButton>
            <CustomerButton
              variant="outline"
              size="sm"
              onClick={() => applyAspectPresetToBox(A4_RATIO)}
            >
              A4
            </CustomerButton>
            <CustomerButton
              variant="outline"
              size="sm"
              onClick={() => applyAspectPresetToBox(1.586)}
            >
              ID
            </CustomerButton>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-purple-200/70 pt-2 dark:border-slate-800">
            <div>
              <div className="flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                <span>Width</span>
                <span>{Math.round(widthPct)}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={96}
                value={Math.round(widthPct)}
                onChange={(e) =>
                  handleScaleDimension("widthPct", Number(e.target.value))
                }
                className="w-full accent-purple-700"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                <span>Height</span>
                <span>{Math.round(heightPct)}%</span>
              </div>
              <input
                type="range"
                min={8}
                max={96}
                value={Math.round(heightPct)}
                onChange={(e) =>
                  handleScaleDimension("heightPct", Number(e.target.value))
                }
                className="w-full accent-purple-700"
              />
            </div>
          </div>
        </div>

        {cropMode === "PERSPECTIVE" && (
          <CustomerAlert variant="info">
            Drag the <strong>4 corner pins</strong> onto the corners of your
            document to flatten angled/trapezoid photos into a straight sheet.
          </CustomerAlert>
        )}

        <div className="flex justify-center rounded-2xl bg-slate-950 p-3 sm:p-4">
          <div
            ref={stageRef}
            onPointerMove={handleStagePointerMove}
            onPointerUp={() => {
              dragStateRef.current = null;
            }}
            onPointerCancel={() => {
              dragStateRef.current = null;
            }}
            className="relative inline-block max-h-[46vh] select-none overflow-hidden"
          >
            <img
              src={workingOriginalSrc}
              alt={item.name}
              draggable={false}
              className="block max-h-[46vh] w-auto max-w-full object-contain"
            />

            {cropMode === "BOX" ? (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const pt = getPointerNorm(e);
                  dragStateRef.current = {
                    type: "BOX",
                    handle: "MOVE",
                    startX: pt.x,
                    startY: pt.y,
                    origBox: box,
                  };
                }}
                style={{
                  left: `${box.x * 100}%`,
                  top: `${box.y * 100}%`,
                  width: `${box.width * 100}%`,
                  height: `${box.height * 100}%`,
                  boxShadow: "0 0 0 9999px rgba(2, 6, 23, 0.58)",
                  touchAction: "none",
                }}
                className="absolute cursor-move border-2 border-purple-400"
              >
                <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                  <div className="border-b border-r border-white/25" />
                  <div className="border-b border-r border-white/25" />
                  <div className="border-b border-white/25" />
                  <div className="border-b border-r border-white/25" />
                  <div className="border-b border-r border-white/25" />
                  <div className="border-b border-white/25" />
                  <div className="border-r border-white/25" />
                  <div className="border-r border-white/25" />
                  <div />
                </div>

                {(["NW", "NE", "SE", "SW"] as const).map((corner) => {
                  const posClass =
                    corner === "NW"
                      ? "-left-2.5 -top-2.5 cursor-nwse-resize"
                      : corner === "NE"
                      ? "-right-2.5 -top-2.5 cursor-nesw-resize"
                      : corner === "SE"
                      ? "-bottom-2.5 -right-2.5 cursor-nwse-resize"
                      : "-bottom-2.5 -left-2.5 cursor-nesw-resize";

                  return (
                    <span
                      key={corner}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.currentTarget.setPointerCapture(e.pointerId);
                        const pt = getPointerNorm(e);
                        dragStateRef.current = {
                          type: "BOX",
                          handle: corner,
                          startX: pt.x,
                          startY: pt.y,
                          origBox: box,
                        };
                      }}
                      style={{ touchAction: "none" }}
                      className={`absolute h-5 w-5 rounded-full border-2 border-white bg-purple-600 shadow ${posClass}`}
                    />
                  );
                })}
              </div>
            ) : (
              <>
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <polygon
                    points={polygonPoints}
                    fill="rgba(124, 58, 237, 0.22)"
                    stroke="#a855f7"
                    strokeWidth="0.7"
                  />
                </svg>

                {corners.map((pt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Corner ${idx + 1}`}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      dragStateRef.current = {
                        type: "CORNER",
                        index: idx as 0 | 1 | 2 | 3,
                      };
                    }}
                    style={{
                      left: `${pt.x * 100}%`,
                      top: `${pt.y * 100}%`,
                      touchAction: "none",
                    }}
                    className="absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-white bg-purple-600 text-[10px] font-extrabold text-white shadow-lg active:cursor-grabbing"
                  >
                    {idx + 1}
                  </button>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </CustomerModalShell>
  );
};

const PhotoLayoutStudioModal = ({
  initialState,
  onApply,
  onClose,
}: PhotoLayoutStudioModalProps) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const [pages, setPages] = useState<StudioPage[]>(() =>
    initialState?.pages?.length
      ? (initialState.pages as StudioPage[])
      : [createBlankPage("CUSTOM_FREE")]
  );
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(
    () => initialState?.pages?.[0]?.items?.[0]?.id ?? null
  );
  const [isFullPreviewMode, setIsFullPreviewMode] = useState<boolean>(false);
  const [documentTitle, setDocumentTitle] = useState(
    initialState?.documentTitle || "Document_Print"
  );
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [isCompiling, setIsCompiling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dragRef = useRef<{
    itemId: string;
    mode: "MOVE" | "RESIZE_SE" | "RESIZE_E" | "RESIZE_S";
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const activePage = pages[activePageIndex] || pages[0];
  const selectedItem =
    activePage.items.find((it) => it.id === selectedItemId) || null;

  const allQueuePhotos: QueuePhotoRef[] = pages.flatMap((pg, pIdx) =>
    pg.items.map((it) => ({ pageIndex: pIdx, item: it }))
  );

  const activeCropIndex = editingItemId
    ? Math.max(
        0,
        allQueuePhotos.findIndex((entry) => entry.item.id === editingItemId)
      )
    : -1;

  const updatePageByIndex = (
    targetPageIndex: number,
    updater: (page: StudioPage) => StudioPage
  ) => {
    setPages((prev) =>
      prev.map((pg, idx) => (idx === targetPageIndex ? updater(pg) : pg))
    );
  };

  const updateActivePage = (updater: (page: StudioPage) => StudioPage) => {
    updatePageByIndex(activePageIndex, updater);
  };

  useEffect(() => {
    const onWindowPointerMove = (e: PointerEvent) => {
      const d = dragRef.current;
      const sheet = sheetRef.current;
      if (!d || !sheet || isFullPreviewMode) return;

      const rect = sheet.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const dxPct = ((e.clientX - d.startClientX) / rect.width) * 100;
      const dyPct = ((e.clientY - d.startClientY) / rect.height) * 100;

      if (d.mode === "MOVE") {
        updateActivePage((pg) => ({
          ...pg,
          items: pg.items.map((it) =>
            it.id === d.itemId
              ? {
                  ...it,
                  xPct: Math.max(0, Math.min(100 - d.origW, d.origX + dxPct)),
                  yPct: Math.max(0, Math.min(100 - d.origH, d.origY + dyPct)),
                }
              : it
          ),
        }));
        return;
      }

      if (d.mode === "RESIZE_E") {
        const nextW = Math.max(8, Math.min(100 - d.origX, d.origW + dxPct));
        updateActivePage((pg) => ({
          ...pg,
          items: pg.items.map((it) =>
            it.id === d.itemId ? { ...it, widthPct: nextW } : it
          ),
        }));
        return;
      }

      if (d.mode === "RESIZE_S") {
        const nextH = Math.max(6, Math.min(100 - d.origY, d.origH + dyPct));
        updateActivePage((pg) => ({
          ...pg,
          items: pg.items.map((it) =>
            it.id === d.itemId ? { ...it, heightPct: nextH } : it
          ),
        }));
        return;
      }

      const nextW = Math.max(8, Math.min(100 - d.origX, d.origW + dxPct));
      const nextH = Math.max(
        6,
        Math.min(100 - d.origY, d.origH * (nextW / d.origW))
      );

      updateActivePage((pg) => ({
        ...pg,
        items: pg.items.map((it) =>
          it.id === d.itemId
            ? { ...it, widthPct: nextW, heightPct: nextH }
            : it
        ),
      }));
    };

    const onWindowPointerUp = () => {
      dragRef.current = null;
    };

    window.addEventListener("pointermove", onWindowPointerMove, {
      passive: false,
    });
    window.addEventListener("pointerup", onWindowPointerUp);
    window.addEventListener("pointercancel", onWindowPointerUp);

    return () => {
      window.removeEventListener("pointermove", onWindowPointerMove);
      window.removeEventListener("pointerup", onWindowPointerUp);
      window.removeEventListener("pointercancel", onWindowPointerUp);
    };
  });

  const handleAddPage = () => {
    const newPage = createBlankPage("CUSTOM_FREE");
    setPages((prev) => [...prev, newPage]);
    setActivePageIndex(pages.length);
    setSelectedItemId(null);
    setError(null);
  };

  const handleDeleteCurrentPage = () => {
    if (pages.length <= 1) {
      updateActivePage((pg) => ({ ...pg, items: [] }));
      setSelectedItemId(null);
      return;
    }
    setPages((prev) => prev.filter((_, idx) => idx !== activePageIndex));
    setActivePageIndex((prev) => Math.max(0, prev - 1));
    setSelectedItemId(null);
  };

  const handleDocumentTypeChange = (nextType: PhotoLayoutPreset) => {
    updateActivePage((pg) => ({
      ...pg,
      documentType: nextType,
      items: applyPresetLayoutToItems(pg.items, nextType),
    }));
  };

  const handleFilesSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError(null);

    const existingCount = activePage.items.length;

    const loadedItems: SheetPhotoItem[] = await Promise.all(
      files.map(
        (file, i) =>
          new Promise<SheetPhotoItem>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => {
              const dataUrl = String(reader.result);
              const img = new Image();
              img.onload = () => {
                const placement = getDefaultPlacementForNewItem(
                  existingCount + i,
                  activePage.documentType,
                  img.width || 800,
                  img.height || 600
                );
                resolve({
                  id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                  originalSrc: dataUrl,
                  processedSrc: dataUrl,
                  name: file.name,
                  naturalWidth: img.width || 800,
                  naturalHeight: img.height || 600,
                  bwFilter: false,
                  ...placement,
                });
              };
              img.src = dataUrl;
            };
            reader.readAsDataURL(file);
          })
      )
    );

    updateActivePage((pg) => ({
      ...pg,
      items: [...pg.items, ...loadedItems],
    }));

    if (loadedItems[0]) {
      setSelectedItemId(loadedItems[0].id);
    }
    e.target.value = "";
  };

  const handleRemoveItem = (targetPageIndex: number, itemId: string) => {
    updatePageByIndex(targetPageIndex, (pg) => ({
      ...pg,
      items: pg.items.filter((it) => it.id !== itemId),
    }));
    if (selectedItemId === itemId) {
      setSelectedItemId(null);
    }
    if (editingItemId === itemId) {
      setEditingItemId(null);
    }
  };

  const handleOpenCropForTarget = () => {
    const target =
      selectedItem || activePage.items[0] || allQueuePhotos[0]?.item || null;
    if (!target) {
      setError("Add a photo first to crop or adjust it.");
      return;
    }
    setSelectedItemId(target.id);
    setEditingItemId(target.id);
  };

  const handleCompilePdf = async () => {
    const totalImages = pages.reduce((sum, p) => sum + p.items.length, 0);
    if (totalImages === 0) {
      setError("Upload at least one photo onto the white A4 sheet first.");
      return;
    }

    setIsCompiling(true);
    setError(null);
    try {
      const draftSheets: A4SheetDraft[] = pages.map((pg) => ({
        id: pg.id,
        items: pg.items.map((it) => ({
          dataUrl: it.processedSrc,
          xPct: it.xPct,
          yPct: it.yPct,
          widthPct: it.widthPct,
          heightPct: it.heightPct,
        })),
      }));

      const { blob, pageCount } =
        await compileCustomA4PagesToPdfBlob(draftSheets);
      const cleanName = `${documentTitle.trim() || "Document_Print"}.pdf`;
      onApply(blob, cleanName, pageCount, {
        documentTitle: documentTitle.trim() || "Document_Print",
        pages,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to generate printable PDF."
      );
    } finally {
      setIsCompiling(false);
    }
  };

  const totalPlacedImages = pages.reduce((sum, p) => sum + p.items.length, 0);
  const nonEmptyPages = pages.filter((p) => p.items.length > 0);

  return (
    <>
      <CustomerModalShell
        headerVariant="clean"
        maxWidthClass="max-w-4xl"
        heightClass="h-[92vh] sm:h-[94vh]"
        title="A4 White Sheet Studio"
        subtitle="Place photos on white A4, drag or scale, or open Crop"
        badgeIcon={
          <div className={CUSTOMER_THEME.iconBoxes.indigo}>
            <CreditCard className="h-5 w-5" />
          </div>
        }
        onClose={onClose}
        footer={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center justify-between gap-2 sm:justify-start">
              <span className="text-[11px] font-semibold text-slate-500">
                {nonEmptyPages.length} pg • {totalPlacedImages} img
              </span>
              <div className="flex items-center gap-1.5">
                <CustomerButton variant="outline" size="sm" onClick={onClose}>
                  Cancel
                </CustomerButton>
                <CustomerButton
                  variant="softPurple"
                  size="sm"
                  disabled={allQueuePhotos.length === 0}
                  onClick={() => {
                    setIsFullPreviewMode(false);
                    handleOpenCropForTarget();
                  }}
                  leftIcon={<Crop className="h-3.5 w-3.5" />}
                >
                  Crop
                </CustomerButton>
                <CustomerButton
                  variant={isFullPreviewMode ? "outline" : "softPurple"}
                  size="sm"
                  disabled={totalPlacedImages === 0}
                  onClick={() => setIsFullPreviewMode((prev) => !prev)}
                  leftIcon={<Eye className="h-3.5 w-3.5" />}
                >
                  {isFullPreviewMode ? "Edit Sheet" : "Preview"}
                </CustomerButton>
              </div>
            </div>

            <CustomerButton
              variant="primary"
              size="md"
              fullWidth
              className="sm:w-auto"
              isLoading={isCompiling}
              disabled={totalPlacedImages === 0}
              onClick={handleCompilePdf}
              leftIcon={<CheckCircle2 className="h-4 w-4" />}
            >
              {initialState ? "Save Updated A4 PDF" : "Add Printable A4 PDF"}
            </CustomerButton>
          </div>
        }
      >
        <div className="flex h-full flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-800/60 sm:px-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {pages.map((pg, idx) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => {
                    setIsFullPreviewMode(false);
                    setActivePageIndex(idx);
                    setSelectedItemId(pg.items[0]?.id ?? null);
                  }}
                  className={`cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                    idx === activePageIndex && !isFullPreviewMode
                      ? "bg-purple-700 text-white shadow-sm"
                      : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  }`}
                >
                  P{idx + 1}{" "}
                  <span className="opacity-75">({pg.items.length})</span>
                </button>
              ))}

              <CustomerButton
                variant="softPurple"
                size="sm"
                onClick={() => {
                  setIsFullPreviewMode(false);
                  handleAddPage();
                }}
                leftIcon={<FilePlus2 className="h-3.5 w-3.5" />}
              >
                + Page
              </CustomerButton>
            </div>

            <div className="flex items-center gap-1.5">
              <CustomerButton
                variant="primary"
                size="sm"
                onClick={() => {
                  setIsFullPreviewMode(false);
                  fileInputRef.current?.click();
                }}
                leftIcon={<ImagePlus className="h-3.5 w-3.5" />}
              >
                Add Photo
              </CustomerButton>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFilesSelected}
                className="hidden"
              />

              <button
                type="button"
                onClick={handleDeleteCurrentPage}
                title={
                  pages.length > 1
                    ? "Delete current page"
                    : "Clear current white page"
                }
                className="cursor-pointer rounded-xl border border-red-200 bg-white p-2 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:bg-slate-900 dark:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {!isFullPreviewMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900/90 sm:px-4">
              <div className="flex min-w-[210px] flex-1 items-center gap-2">
                <LayoutTemplate className="h-3.5 w-3.5 shrink-0 text-purple-600" />
                <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  P{activePageIndex + 1} Type:
                </span>
                <select
                  value={activePage.documentType}
                  onChange={(e) =>
                    handleDocumentTypeChange(
                      e.target.value as PhotoLayoutPreset
                    )
                  }
                  className={`${CUSTOMER_THEME.inputs.select} flex-1 py-1.5`}
                >
                  {DOCUMENT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-slate-500">
                  File:
                </span>
                <input
                  type="text"
                  value={documentTitle}
                  onChange={(e) => setDocumentTitle(e.target.value)}
                  placeholder="Document_Print"
                  className={`${CUSTOMER_THEME.inputs.select} w-32 py-1.5 sm:w-40`}
                />
              </div>
            </div>
          )}

          {isFullPreviewMode ? (
            <div className="flex-1 space-y-5 overflow-y-auto bg-slate-200/80 p-3 dark:bg-slate-950/80 sm:p-5">
              <div className="mx-auto max-w-xl">
                <CustomerAlert variant="success">
                  Exact A4 print preview ({nonEmptyPages.length} page(s)). Tap{" "}
                  <strong>Edit Sheet</strong> to adjust placement or{" "}
                  <strong>Add Printable A4 PDF</strong> to save.
                </CustomerAlert>
              </div>

              {nonEmptyPages.map((pg, idx) => (
                <div
                  key={pg.id}
                  className="mx-auto flex flex-col items-center space-y-2"
                >
                  <span className="rounded-full bg-slate-800 px-3 py-1 text-xs font-bold text-white">
                    Print Page {idx + 1} of {nonEmptyPages.length}
                  </span>
                  <div className="relative aspect-[210/297] w-full max-w-[360px] overflow-hidden rounded-sm border border-slate-300 bg-white shadow-2xl sm:max-w-[440px]">
                    {pg.items.map((item) => (
                      <img
                        key={item.id}
                        src={item.processedSrc}
                        alt={item.name}
                        style={{
                          position: "absolute",
                          left: `${item.xPct}%`,
                          top: `${item.yPct}%`,
                          width: `${item.widthPct}%`,
                          height: `${item.heightPct}%`,
                        }}
                        className="object-fill"
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto bg-slate-200/75 p-3 dark:bg-slate-950/80 sm:p-4">
              <div className="w-full max-w-[340px] sm:max-w-[380px]">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-400">
                  <span>A4 • Page {activePageIndex + 1}</span>
                  <span>Drag move • Handles scale</span>
                </div>

                <div
                  ref={sheetRef}
                  onPointerDown={() => setSelectedItemId(null)}
                  style={{ touchAction: "none" }}
                  className="relative aspect-[210/297] w-full select-none overflow-hidden rounded-sm border border-slate-300 bg-white shadow-2xl"
                >
                  <div className="pointer-events-none absolute inset-[4%] border border-dashed border-slate-200" />
                  <div className="pointer-events-none absolute inset-y-[4%] left-1/2 border-l border-dashed border-slate-200/80" />

                  {activePage.items.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center p-5 text-center">
                      <div className={CUSTOMER_THEME.iconBoxes.purple}>
                        <ImagePlus className="h-5 w-5" />
                      </div>
                      <p className="mt-2.5 text-sm font-extrabold text-slate-800">
                        Blank White A4 Page
                      </p>
                      <p className="mt-1 max-w-xs text-xs text-slate-500">
                        Tap <strong>Add Photo</strong> to place images into the
                        left & right halves of this white A4 sheet.
                      </p>
                      <CustomerButton
                        className="mt-3.5"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                        leftIcon={<ImagePlus className="h-4 w-4" />}
                      >
                        Add Photos Now
                      </CustomerButton>
                    </div>
                  ) : (
                    activePage.items.map((item) => {
                      const isSelected = item.id === selectedItemId;

                      return (
                        <div
                          key={item.id}
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            setSelectedItemId(item.id);
                            dragRef.current = {
                              itemId: item.id,
                              mode: "MOVE",
                              startClientX: e.clientX,
                              startClientY: e.clientY,
                              origX: item.xPct,
                              origY: item.yPct,
                              origW: item.widthPct,
                              origH: item.heightPct,
                            };
                          }}
                          style={{
                            left: `${item.xPct}%`,
                            top: `${item.yPct}%`,
                            width: `${item.widthPct}%`,
                            height: `${item.heightPct}%`,
                            touchAction: "none",
                          }}
                          className={`group absolute cursor-move ${
                            isSelected
                              ? "z-20 ring-2 ring-purple-600"
                              : "z-10 hover:ring-1 hover:ring-purple-400"
                          }`}
                        >
                          <img
                            src={item.processedSrc}
                            alt={item.name}
                            draggable={false}
                            className="h-full w-full object-fill"
                          />

                          {isSelected && (
                            <>
                              <span
                                title="Drag to scale Width"
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  dragRef.current = {
                                    itemId: item.id,
                                    mode: "RESIZE_E",
                                    startClientX: e.clientX,
                                    startClientY: e.clientY,
                                    origX: item.xPct,
                                    origY: item.yPct,
                                    origW: item.widthPct,
                                    origH: item.heightPct,
                                  };
                                }}
                                style={{ touchAction: "none" }}
                                className="absolute -right-2 top-1/2 h-5 w-2.5 -translate-y-1/2 cursor-ew-resize rounded-full border border-white bg-purple-700 shadow"
                              />

                              <span
                                title="Drag to scale Height"
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  dragRef.current = {
                                    itemId: item.id,
                                    mode: "RESIZE_S",
                                    startClientX: e.clientX,
                                    startClientY: e.clientY,
                                    origX: item.xPct,
                                    origY: item.yPct,
                                    origW: item.widthPct,
                                    origH: item.heightPct,
                                  };
                                }}
                                style={{ touchAction: "none" }}
                                className="absolute -bottom-2 left-1/2 h-2.5 w-5 -translate-x-1/2 cursor-ns-resize rounded-full border border-white bg-purple-700 shadow"
                              />

                              <span
                                title="Drag corner to scale"
                                onPointerDown={(e) => {
                                  e.stopPropagation();
                                  dragRef.current = {
                                    itemId: item.id,
                                    mode: "RESIZE_SE",
                                    startClientX: e.clientX,
                                    startClientY: e.clientY,
                                    origX: item.xPct,
                                    origY: item.yPct,
                                    origW: item.widthPct,
                                    origH: item.heightPct,
                                  };
                                }}
                                style={{ touchAction: "none" }}
                                className="absolute -bottom-2.5 -right-2.5 h-5 w-5 cursor-nwse-resize rounded-full border-2 border-white bg-purple-700 shadow"
                              />
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {error && (
                  <CustomerAlert variant="error" className="mt-2.5">
                    {error}
                  </CustomerAlert>
                )}
              </div>
            </div>
          )}
        </div>
      </CustomerModalShell>

      {editingItemId && allQueuePhotos[activeCropIndex] && (
        <AdvancedCropDialog
          allItems={allQueuePhotos}
          activeIndex={activeCropIndex}
          onSelectIndex={(nextIdx) => {
            const nextEntry = allQueuePhotos[nextIdx];
            if (nextEntry) {
              setActivePageIndex(nextEntry.pageIndex);
              setSelectedItemId(nextEntry.item.id);
              setEditingItemId(nextEntry.item.id);
            }
          }}
          onSaveItem={(pIdx, itemId, result) => {
            updatePageByIndex(pIdx, (pg) => ({
              ...pg,
              items: pg.items.map((it) =>
                it.id === itemId
                  ? {
                      ...it,
                      processedSrc: result.dataUrl,
                      naturalWidth: result.width,
                      naturalHeight: result.height,
                      bwFilter: false,
                      widthPct: result.widthPct,
                      heightPct: result.heightPct,
                      xPct: result.xPct,
                      yPct: result.yPct,
                      cropMode: result.cropMode,
                      cropBox: result.cropBox,
                      cropCorners: result.cropCorners,
                      rotationDeg: result.rotationDeg,
                    }
                  : it
              ),
            }));
          }}
          onRemoveItem={(pIdx, itemId) => handleRemoveItem(pIdx, itemId)}
          onClose={() => setEditingItemId(null)}
        />
      )}
    </>
  );
};

export default PhotoLayoutStudioModal;