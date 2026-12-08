import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "bg-[#fc4c02]/12 text-[#d93d00] dark:text-[#ff7d47] border-[#fc4c02]/30",
        secondary:
          "bg-[#f2f2f0] text-[#3a3a37] border-[#e4e4e0] dark:bg-[#1f1f1c] dark:text-zinc-300 dark:border-[#2e2e2a]",
        success:
          "bg-[#1f9d55]/12 text-[#13703b] dark:text-[#34d399] border-[#1f9d55]/30",
        warning:
          "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
        destructive:
          "bg-[#e5484d]/12 text-[#b4232a] dark:text-[#f87171] border-[#e5484d]/30",
        outline: "text-[#3a3a37] border-[#d4d4cf] dark:text-zinc-300 dark:border-[#2e2e2a]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
