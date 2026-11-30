import { useEffect, useState } from "react";
import { Eye, FileSliders, FileText, Minus, Plus, Trash2 } from "lucide-react";
import type {
  PublicShopProfile,
  StagedCartItem,
} from "../../types/customer.types";
import {
  ALL_BINDING_TYPES,
  ALL_COLOR_MODES,
  ALL_PAPER_SIZES,
  ALL_PRINT_SIDES,
  estimateItemCost,
} from "../../utils/pricingUtils";
import { CUSTOMER_THEME } from "../../styles/customerTheme";
import { CustomerBadge, CustomerCard } from "../ui";

interface PrintQueueItemCardProps {
  item: StagedCartItem;
  shop: PublicShopProfile;
  disabled: boolean;
  isPreparingPreview: boolean;
  onPreview: (item: StagedCartItem) => void;
  onEditPdf: (itemId: string) => void;
  onEditPhotoSheet: (itemId: string) => void;
  onRemove: (itemId: string) => void;
  onUpdateOption: <K extends keyof StagedCartItem>(
    itemId: string,
    field: K,
    value: StagedCartItem[K]
  ) => void;
}

const MIN_COPIES = 1;
const MAX_COPIES = 200;

function clampCopies(value: number): number {
  if (!Number.isFinite(value)) return MIN_COPIES;
  return Math.max(MIN_COPIES, Math.min(MAX_COPIES, Math.floor(value)));
}

const PrintQueueItemCard = ({
  item,
  shop,
  disabled,
  isPreparingPreview,
  onPreview,
  onEditPdf,
  onEditPhotoSheet,
  onRemove,
  onUpdateOption,
}: PrintQueueItemCardProps) => {
  const [copiesDraft, setCopiesDraft] = useState<string>(String(item.copies));
  const itemEstimate = estimateItemCost(item, shop);

  useEffect(() => {
    setCopiesDraft(String(item.copies));
  }, [item.copies]);

  const commitCopies = (rawValue: string) => {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      setCopiesDraft(String(item.copies));
      return;
    }
    const clamped = clampCopies(Number(trimmed));
    setCopiesDraft(String(clamped));
    if (clamped !== item.copies) {
      onUpdateOption(item.id, "copies", clamped);
    }
  };

  const handleStepCopies = (delta: number) => {
    const base = copiesDraft.trim() ? Number(copiesDraft) : item.copies;
    const next = clampCopies((Number.isFinite(base) ? base : item.copies) + delta);
    setCopiesDraft(String(next));
    if (next !== item.copies) {
      onUpdateOption(item.id, "copies", next);
    }
  };

  return (
    <CustomerCard variant="subtle" className="space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={CUSTOMER_THEME.iconBoxes.purple}>
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="max-w-[200px] truncate text-sm font-extrabold text-slate-900 dark:text-white sm:max-w-xs">
                {item.fileName}
              </p>
              {item.isEdited && (
                <CustomerBadge
                  variant="emerald"
                  className="px-2 py-0.5 text-[10px]"
                >
                  Edited Ready
                </CustomerBadge>
              )}
            </div>
            <p className="text-xs text-slate-500">
              {item.pageCount} page{item.pageCount === 1 ? "" : "s"} •{" "}
              {(item.fileSizeBytes / 1024).toFixed(1)} KB
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onPreview(item)}
            disabled={disabled || isPreparingPreview}
            className={`${CUSTOMER_THEME.buttons.base} ${CUSTOMER_THEME.buttons.sizes.sm} ${CUSTOMER_THEME.buttons.variants.outline}`}
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Preview</span>
          </button>

          {item.sourceType === "PDF" && item.originalPdfBytes && (
            <button
              type="button"
              onClick={() => onEditPdf(item.id)}
              disabled={disabled}
              className={`${CUSTOMER_THEME.buttons.base} ${CUSTOMER_THEME.buttons.sizes.sm} ${CUSTOMER_THEME.buttons.variants.softPurple}`}
            >
              <FileSliders className="h-3.5 w-3.5" />
              <span>Edit PDF</span>
            </button>
          )}

          {item.sourceType === "PHOTO_LAYOUT" && (
            <button
              type="button"
              onClick={() => onEditPhotoSheet(item.id)}
              disabled={disabled}
              className={`${CUSTOMER_THEME.buttons.base} ${CUSTOMER_THEME.buttons.sizes.sm} ${CUSTOMER_THEME.buttons.variants.softPurple}`}
            >
              <FileSliders className="h-3.5 w-3.5" />
              <span>Edit Sheet</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onRemove(item.id)}
            disabled={disabled}
            aria-label="Remove item"
            className="cursor-pointer rounded-xl border border-red-200 bg-white p-2 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900/50 dark:bg-slate-900 dark:text-red-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className={CUSTOMER_THEME.inputs.label}>Color Mode</label>
          <select
            value={item.colorMode}
            disabled={disabled}
            onChange={(e) =>
              onUpdateOption(
                item.id,
                "colorMode",
                e.target.value as StagedCartItem["colorMode"]
              )
            }
            className={CUSTOMER_THEME.inputs.select}
          >
            {ALL_COLOR_MODES.map((opt) => {
              const rate = shop.colorPrices?.[opt.value];
              const enabled = rate !== undefined;
              return (
                <option key={opt.value} value={opt.value} disabled={!enabled}>
                  {opt.label} {enabled ? `(₹${rate}/pg)` : "(Unavailable)"}
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label className={CUSTOMER_THEME.inputs.label}>Paper Size</label>
          <select
            value={item.paperSize}
            disabled={disabled}
            onChange={(e) =>
              onUpdateOption(
                item.id,
                "paperSize",
                e.target.value as StagedCartItem["paperSize"]
              )
            }
            className={CUSTOMER_THEME.inputs.select}
          >
            {ALL_PAPER_SIZES.map((opt) => {
              const mult = shop.sizeMultipliers?.[opt.value];
              const enabled = mult !== undefined;
              return (
                <option key={opt.value} value={opt.value} disabled={!enabled}>
                  {opt.label} {enabled ? `(${mult}x)` : "(Unavailable)"}
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label className={CUSTOMER_THEME.inputs.label}>Print Side</label>
          <select
            value={item.printSide}
            disabled={disabled}
            onChange={(e) =>
              onUpdateOption(
                item.id,
                "printSide",
                e.target.value as StagedCartItem["printSide"]
              )
            }
            className={CUSTOMER_THEME.inputs.select}
          >
            {ALL_PRINT_SIDES.map((opt) => {
              const rateConfigured =
                shop.sideMultipliers?.[opt.value] !== undefined;
              const enoughPages =
                opt.value === "SINGLE_SIDED" || item.pageCount >= 2;
              const enabled = rateConfigured && enoughPages;
              const mult = shop.sideMultipliers?.[opt.value];
              return (
                <option key={opt.value} value={opt.value} disabled={!enabled}>
                  {opt.label}{" "}
                  {!rateConfigured
                    ? "(Unavailable)"
                    : !enoughPages
                    ? "(Needs 2+ pg)"
                    : `(${mult}x)`}
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label className={CUSTOMER_THEME.inputs.label}>Binding</label>
          <select
            value={item.bindingType}
            disabled={disabled}
            onChange={(e) =>
              onUpdateOption(
                item.id,
                "bindingType",
                e.target.value as StagedCartItem["bindingType"]
              )
            }
            className={CUSTOMER_THEME.inputs.select}
          >
            {ALL_BINDING_TYPES.map((opt) => {
              const price = shop.bindingPrices?.[opt.value];
              const rateConfigured = price !== undefined;
              const enoughPages =
                opt.value === "NONE" || item.pageCount >= 2;
              const enabled = rateConfigured && enoughPages;
              return (
                <option key={opt.value} value={opt.value} disabled={!enabled}>
                  {opt.label}{" "}
                  {!rateConfigured
                    ? "(Unavailable)"
                    : !enoughPages
                    ? "(Needs 2+ pg)"
                    : price !== undefined && price > 0
                    ? `(+₹${price})`
                    : "(Free)"}
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label className={CUSTOMER_THEME.inputs.label}>Copies</label>
          <div className="flex items-center overflow-hidden rounded-xl border border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => handleStepCopies(-1)}
              disabled={disabled || item.copies <= MIN_COPIES}
              aria-label="Decrease copies"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center text-slate-700 transition hover:bg-purple-50 hover:text-purple-700 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-purple-400"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>

            <input
              type="number"
              inputMode="numeric"
              min={MIN_COPIES}
              max={MAX_COPIES}
              value={copiesDraft}
              disabled={disabled}
              aria-label="Number of copies"
              onChange={(e) => {
                const nextText = e.target.value;
                setCopiesDraft(nextText);
                const parsed = Number(nextText);
                if (
                  nextText.trim() !== "" &&
                  Number.isFinite(parsed) &&
                  parsed >= MIN_COPIES &&
                  parsed <= MAX_COPIES
                ) {
                  onUpdateOption(item.id, "copies", Math.floor(parsed));
                }
              }}
              onBlur={() => commitCopies(copiesDraft)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitCopies(copiesDraft);
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  handleStepCopies(1);
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  handleStepCopies(-1);
                }
              }}
              className="h-9 w-full min-w-0 border-x border-slate-200 bg-transparent px-2 text-center text-xs font-extrabold text-slate-900 focus:outline-none dark:border-slate-800 dark:text-white [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />

            <button
              type="button"
              onClick={() => handleStepCopies(1)}
              disabled={disabled || item.copies >= MAX_COPIES}
              aria-label="Increase copies"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center text-slate-700 transition hover:bg-purple-50 hover:text-purple-700 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-purple-400"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end border-t border-slate-200/70 pt-2.5 text-xs dark:border-slate-700/70">
        <span className="text-slate-500">
          Estimated Item Cost:{" "}
          <strong className="text-sm font-extrabold text-slate-900 dark:text-white">
            ₹{itemEstimate.toFixed(2)}
          </strong>
        </span>
      </div>
    </CustomerCard>
  );
};

export default PrintQueueItemCard;