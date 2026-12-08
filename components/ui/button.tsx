import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-full text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fc4c02] focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97] cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#0f0f0e] text-[#fafaf9] hover:bg-[#272724] dark:bg-[#f5f5f3] dark:text-[#0f0f0e] dark:hover:bg-white shadow-sm",
        accent:
          "bg-[#fc4c02] text-white hover:bg-[#e04300] shadow-sm",
        secondary:
          "bg-[#f2f2f0] border border-[#e4e4e0] text-[#0f0f0e] hover:bg-[#e9e9e6] dark:bg-[#1c1c1a] dark:border-[#2c2c28] dark:text-[#f5f5f3] dark:hover:bg-[#252522]",
        outline:
          "border border-[#d4d4cf] dark:border-[#2e2e2a] bg-transparent text-[#0f0f0e] dark:text-zinc-200 hover:bg-[#f2f2f0] dark:hover:bg-zinc-800/70",
        ghost:
          "hover:bg-[#f2f2f0] dark:hover:bg-zinc-800/70 text-[#3a3a37] dark:text-zinc-300",
        destructive:
          "bg-[#b4232a] text-white hover:bg-[#991b1b]",
        link: "text-[#fc4c02] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 rounded-full px-3.5 text-xs",
        lg: "h-12 rounded-full px-7 text-sm font-medium",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
