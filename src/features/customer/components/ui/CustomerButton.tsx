import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2 } from "lucide-react";
import {
  CUSTOMER_THEME,
  type CustomerButtonSize,
  type CustomerButtonVariant,
} from "../../styles/customerTheme";

interface CustomerButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: CustomerButtonVariant;
  size?: CustomerButtonSize;
  isLoading?: boolean;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  children: ReactNode;
}

const CustomerButton = ({
  variant = "primary",
  size = "md",
  isLoading = false,
  fullWidth = false,
  leftIcon,
  rightIcon,
  disabled,
  className = "",
  children,
  ...rest
}: CustomerButtonProps) => {
  const classes = [
    CUSTOMER_THEME.buttons.base,
    CUSTOMER_THEME.buttons.sizes[size],
    CUSTOMER_THEME.buttons.variants[variant],
    fullWidth ? "w-full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type="button"
      disabled={disabled || isLoading}
      className={classes}
      {...rest}
    >
      {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : leftIcon}
      <span>{children}</span>
      {!isLoading && rightIcon}
    </button>
  );
};

export default CustomerButton;