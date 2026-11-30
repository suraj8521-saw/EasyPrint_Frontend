import type { ReactNode } from "react";
import {
  CUSTOMER_THEME,
  type CustomerBadgeVariant,
} from "../../styles/customerTheme";

interface CustomerBadgeProps {
  variant?: CustomerBadgeVariant;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
}

const CustomerBadge = ({
  variant = "purple",
  icon,
  className = "",
  children,
}: CustomerBadgeProps) => {
  return (
    <span
      className={`${CUSTOMER_THEME.badges.base} ${CUSTOMER_THEME.badges.variants[variant]} ${className}`.trim()}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
};

export default CustomerBadge;