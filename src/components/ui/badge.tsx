import { cn } from '@/src/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';

const badgeVariants = cva('inline-flex items-center rounded-full py-0.5 text-[10px] font-semibold leading-none', {
  variants: {
    variant: {
      default: 'bg-[#e8f3ff] px-2 text-[#1985ff]',
      secondary: 'bg-[#eef1f4] px-2 text-[#555]',
      outline: 'border border-[#e0e5ec] bg-white px-2 text-[#555]',
      unread: 'bg-[#1985ff] px-2 text-white',
      status: 'px-1.5',
      tracker: 'bg-[#eef1f4] px-2 text-[#505050]',
      issueId: 'bg-[#e8f3ff] px-2 text-[#1985ff] font-bold',
    },
  },
  defaultVariants: { variant: 'default' },
});

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
