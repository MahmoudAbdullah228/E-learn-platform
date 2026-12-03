import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from '@/i18n';

export function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto max-w-[600px] px-md py-section text-center">
      <div className="bg-surface rounded-xxl p-xxxl shadow-raised space-y-md">
        <span className="inline-block text-[12px] font-bold uppercase tracking-[0.06em] text-primary">
          {t('pages.notFoundCode')}
        </span>
        <h1 className="text-[32px] font-bold text-ink">{t('pages.notFoundTitle')}</h1>
        <p className="text-[14px] text-ink-secondary">
          {t('pages.notFoundDescription')}
        </p>
        <div className="pt-sm">
          <Link
            to="/"
            className="inline-flex items-center gap-xs bg-primary hover:bg-primary-light text-on-primary text-[14px] font-semibold leading-none rounded-sm px-xl py-sm shadow-button transition-colors"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            {t('pages.backToHome')}
          </Link>
        </div>
      </div>
    </div>
  );
}
