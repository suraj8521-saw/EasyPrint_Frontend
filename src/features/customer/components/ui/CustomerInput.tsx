import type { InputHTMLAttributes, ReactNode } from "react";
import { CUSTOMER_THEME } from "../../styles/customerTheme";

interface CustomerInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  leftIcon?: ReactNode;
  mono?: boolean;
}

const CustomerInput = ({
  label,
  leftIcon,
  mono = false,
  className = "",
  ...rest
}: CustomerInputProps) => {
  return (
    <div className="w-full">
      {label && <label className={CUSTOMER_THEME.inputs.label}>{label}</label>}
      <div className="relative">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
            {leftIcon}
          </span>
        )}
        <input
          className={`${CUSTOMER_THEME.inputs.field} ${
            leftIcon ? "pl-9" : ""
          } ${mono ? "font-mono uppercase" : ""} ${className}`.trim()}
          {...rest}
        />
      </div>
    </div>
  );
};

export default CustomerInput;