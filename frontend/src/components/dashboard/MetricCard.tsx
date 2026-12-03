import { Card, Statistic } from 'antd';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ProgressBar } from '@/components/dashboard/ProgressBar';
import { cn } from '@/lib/cn';

type MetricIconTone = 'teal' | 'green' | 'blue' | 'rose';

interface MetricCardProps {
  label: string;
  value: string | number;
  icon?: ReactNode;
  iconTone?: MetricIconTone;
  progressPercent?: number;
  to?: string;
  className?: string;
}

const toneClasses: Record<MetricIconTone, string> = {
  teal: 'bg-primary-tint text-primary',
  green: 'bg-tint-green text-success-strong',
  blue: 'bg-tint-blue text-primary',
  rose: 'bg-tint-rose text-error',
};

export function MetricCard({
  label,
  value,
  icon,
  iconTone = 'teal',
  progressPercent,
  to,
  className,
}: MetricCardProps) {
  const interactiveClasses = to
    ? 'cursor-pointer transition-all hover:border-primary-light hover:shadow-tile-hover'
    : undefined;

  const card =
    progressPercent !== undefined ? (
      <Card
        className={cn('rounded-lg shadow-card border-hairline', interactiveClasses, className)}
        styles={{ body: { padding: 16 } }}
      >
        <div className="space-y-xs">
          <div className="flex items-center justify-between gap-xs">
            <span className="text-[12px] text-ink-muted">{label}</span>
            <span className="text-[18px] font-bold text-ink">{value}</span>
          </div>
          <ProgressBar percent={progressPercent} showMeta={false} />
        </div>
      </Card>
    ) : (
      <Card
        className={cn('rounded-lg shadow-card border-hairline', interactiveClasses, className)}
        styles={{ body: { padding: 16 } }}
      >
        <div className="flex items-center gap-md">
          {icon && (
            <div
              className={cn(
                'h-11 w-11 rounded-full flex items-center justify-center text-[18px] shrink-0 transition-transform group-hover:scale-105',
                toneClasses[iconTone],
              )}
            >
              {icon}
            </div>
          )}
          <Statistic
            title={<span className="text-[12px] text-ink-muted">{label}</span>}
            value={value}
            styles={{
              content: {
                fontSize: 24,
                fontWeight: 700,
                lineHeight: 1.2,
                color: '#071952',
              },
            }}
          />
        </div>
      </Card>
    );

  if (to) {
    return (
      <Link
        to={to}
        className="group block rounded-lg no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {card}
      </Link>
    );
  }

  return card;
}
