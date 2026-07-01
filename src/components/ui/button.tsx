import { cn } from '@/src/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ButtonHTMLAttributes } from 'react';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1985ff]/40 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-[#1985ff] text-white shadow-sm hover:bg-[#1476e6]',
        secondary: 'border border-[#1985ff] bg-white text-[#1985ff] hover:bg-[#e8f3ff]',
        outline: 'border border-[#e0e5ec] bg-white text-[#333] hover:border-[#1985ff] hover:text-[#1985ff]',
        ghost: 'text-[#787c81] hover:bg-[#eef1f4] hover:text-[#333]',
        destructive: 'bg-[#fc5c65] text-white hover:opacity-90',
        danger: 'bg-[#e20000] text-white hover:bg-[#c90000]',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-md px-3 text-xs',
        icon: 'h-8 w-8 rounded-md',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  ),
);
Button.displayName = 'Button';
