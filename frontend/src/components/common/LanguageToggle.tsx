import { Languages } from 'lucide-react';
import { useTranslation } from '@/i18n';
import { cn } from '@/lib/cn';

interface LanguageToggleProps {
  className?: string;
}

export function LanguageToggle({ className }: LanguageToggleProps) {
  const { lang, toggleLanguage, t } = useTranslation();

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      aria-label={t('common.languageToggleAria')}
      data-testid="language-toggle"
      data-lang={lang}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-sm border border-border bg-surface px-sm text-[13px] font-semibold text-ink transition-colors hover:border-primary hover:bg-primary-wash hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer shrink-0',
        className,
      )}
    >
      <Languages className="size-4 text-primary" aria-hidden="true" />
      <span>{t('common.languageToggle')}</span>
    </button>
  );
}
