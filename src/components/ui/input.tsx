import { cn } from '@/src/lib/utils';

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'flex h-9 w-full rounded-lg border border-[#e0e5ec] bg-white px-3 py-1 text-sm text-[#333] shadow-sm placeholder:text-[#787c81] focus-visible:border-[#1985ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1985ff]/20',
        className,
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('text-xs font-semibold uppercase tracking-wide text-[#787c81]', className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'flex min-h-24 w-full rounded-lg border border-[#e0e5ec] bg-white px-3 py-2 text-sm focus-visible:border-[#1985ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1985ff]/20',
        className,
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'flex h-9 w-full rounded-lg border border-[#e0e5ec] bg-white px-3 py-1 text-sm text-[#333] focus-visible:border-[#1985ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1985ff]/20',
        className,
      )}
      {...props}
    />
  );
}

export function Switch({
  checked,
  onCheckedChange,
  id,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
        checked ? 'bg-[#1985ff]' : 'bg-[#e0e5ec]',
      )}
    >
      <span
        className={cn(
          'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition',
          checked ? 'translate-x-5' : 'translate-x-0',
        )}
      />
    </button>
  );
}
