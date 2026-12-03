import { useTranslation } from '@/i18n';

export function ChunkFallback() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center p-xl">
      <div className="bg-surface rounded-lg px-xl py-md shadow-card text-[14px] text-ink-secondary">
        {t('common.loadingWorkspace')}
      </div>
    </div>
  );
}
