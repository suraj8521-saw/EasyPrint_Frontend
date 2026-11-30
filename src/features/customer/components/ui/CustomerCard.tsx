import type { HTMLAttributes, ReactNode } from "react";
import { CUSTOMER_THEME } from "../../styles/customerTheme";

type CardVariant = "default" | "subtle" | "hero";

interface CustomerCardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  children: ReactNode;
}

const VARIANT_MAP: Record<CardVariant, string> = {
  default: CUSTOMER_THEME.surfaces.card,
  subtle: CUSTOMER_THEME.surfaces.cardSubtle,
  hero: `rounded-3xl border border-purple-200/80 shadow-xl ${CUSTOMER_THEME.gradients.heroBanner}`,
};

const CustomerCard = ({
  variant = "default",
  className = "",
  children,
  ...rest
}: CustomerCardProps) => {
  return (
    <div className={`${VARIANT_MAP[variant]} ${className}`.trim()} {...rest}>
      {children}
    </div>
  );
};

export default CustomerCard;