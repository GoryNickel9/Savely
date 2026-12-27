import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router';

interface BackPageHeadingProps {
  to: string;
  backLabel: string;
  title: string;
  subtitle?: string;
}

export default function BackPageHeading({ to, backLabel, title, subtitle }: BackPageHeadingProps) {
  return (
    <div className="flex min-w-0 items-center gap-4">
      <Link
        to={to}
        aria-label={backLabel}
        title={backLabel}
        className="grid size-11 shrink-0 place-items-center rounded-lg border bg-card text-primary hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft className="size-5" aria-hidden="true" />
      </Link>
      <div className="min-w-0 break-words">
        <h1 className="text-3xl font-display font-bold">{title}</h1>
        {subtitle && <p className="text-muted-foreground">{subtitle}</p>}
      </div>
    </div>
  );
}
