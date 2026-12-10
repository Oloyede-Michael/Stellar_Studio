import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.75 rounded-lg text-[13px] font-[550] cursor-pointer disabled:cursor-default disabled:opacity-55",
  {
    variants: {
      variant: {
        default: "border border-[#364343] bg-[#171e1e] hover:border-[#93c2c0]",
        primary: "border border-[#d3f8f6] bg-[#d3f8f6] text-[#182f2e]",
      },
      size: {
        default: "min-h-8.5 px-2.75 py-1.5",
        sm: "min-h-7 px-1.5 py-0.75",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
