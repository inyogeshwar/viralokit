import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-[10px] border border-[#e4e4e0] dark:border-[#262623] bg-white dark:bg-[#111110] px-3 py-2 text-sm text-[#0f0f0e] dark:text-[#f5f5f3] placeholder:text-[#8e8e88] focus:outline-none focus:ring-2 focus:ring-[#fc4c02]/50 disabled:cursor-not-allowed disabled:opacity-50 transition-colors",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
