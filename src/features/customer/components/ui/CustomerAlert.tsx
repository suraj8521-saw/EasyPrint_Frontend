import type { ReactNode } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  ShieldAlert,
} from "lucide-react";
import {
  CUSTOMER_THEME,
  type CustomerAlertVariant,
} from "../../styles/customerTheme";

interface CustomerAlertProps {
  variant?: CustomerAlertVariant;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}

const DEFAULT_ICONS: Record<CustomerAlertVariant, ReactNode> = {
  error: <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />,
  warning: <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />,
  info: <Info className="mt-0.5 h-4 w-4 shrink-0 text-purple-600" />,
  success: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />,
};

const CustomerAlert = ({
  variant = "info",
  icon,
  className = "",
  children,
}: CustomerAlertProps) => {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`${CUSTOMER_THEME.alerts.base} ${CUSTOMER_THEME.alerts.variants[variant]} ${className}`.trim()}
    >
      {icon ?? DEFAULT_ICONS[variant]}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
};

export default CustomerAlert;