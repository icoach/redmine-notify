import { cn } from '@/src/lib/utils';

const LOGO_URL = chrome.runtime.getURL('icon/32.png');

export function BrandLogo({ className, size = 24 }: { className?: string; size?: number }) {
  return (
    <img
      src={LOGO_URL}
      alt="RedmineX"
      width={size}
      height={size}
      className={cn('shrink-0 rounded-md', className)}
    />
  );
}

export function AppHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex items-center gap-3 border-b border-[#edeff0] bg-white px-4 py-3">
      <BrandLogo size={28} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold tracking-tight text-[#1d2630]">
          Redmine<span className="text-[#e20000]">X</span>
          <span className="ml-1.5 font-semibold text-[#787c81]">Notify</span>
        </p>
        {subtitle ? <p className="truncate text-xs text-[#787c81]">{subtitle}</p> : null}
        {!subtitle && title ? <p className="truncate text-xs text-[#787c81]">{title}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
    </header>
  );
}

export function PanelCard({
  title,
  icon,
  actions,
  children,
  className,
}: {
  title: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('rx-card overflow-hidden', className)}>
      <div className="flex items-center justify-between border-b border-[#edeff0] bg-white px-4 py-2.5">
        <div className="rx-section-title">
          {icon}
          <span>{title}</span>
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
