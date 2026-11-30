import type { ReactNode } from "react";
import { X } from "lucide-react";
import { CUSTOMER_THEME } from "../../styles/customerTheme";
import CustomerBadge from "./CustomerBadge";

interface CustomerModalShellProps {
  title: string;
  subtitle?: string;
  badgeText?: string;
  badgeIcon?: ReactNode;
  headerRight?: ReactNode;
  headerVariant?: "gradient" | "clean";
  maxWidthClass?: string;
  heightClass?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}

const CustomerModalShell = ({
  title,
  subtitle,
  badgeText,
  badgeIcon,
  headerRight,
  headerVariant = "gradient",
  maxWidthClass = "max-w-md",
  heightClass = "",
  onClose,
  footer,
  children,
}: CustomerModalShellProps) => {
  const isGradient = headerVariant === "gradient";

  return (
    <div
      className={CUSTOMER_THEME.surfaces.modalBackdrop}
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`${CUSTOMER_THEME.surfaces.modalShell} ${maxWidthClass} ${heightClass}`.trim()}
      >
        {isGradient ? (
          <div
            className={`relative px-6 py-5 ${CUSTOMER_THEME.gradients.modalHeader}`}
          >
            <div className="flex items-center justify-between pr-8">
              {badgeText && (
                <CustomerBadge variant="glass" icon={badgeIcon}>
                  {badgeText}
                </CustomerBadge>
              )}
              {headerRight}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="absolute right-4 top-4 cursor-pointer rounded-full bg-white/15 p-1.5 text-white transition hover:bg-white/25"
            >
              <X className="h-4 w-4" />
            </button>

            <h2 className="mt-3 text-xl font-extrabold tracking-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-xs text-purple-100">{subtitle}</p>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              {badgeIcon}
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
                  {title}
                </h2>
                {subtitle && (
                  <p className="max-w-[230px] truncate text-xs text-slate-500 sm:max-w-md">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="cursor-pointer rounded-full p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export default CustomerModalShell;