import { getLanguage } from '@/i18n';

const formatters = {
  en: new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }),
  ar: new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeZone: 'UTC' }),
};

export function formatStreakRewardDate(date: string) {
  const lang = getLanguage();
  return formatters[lang].format(new Date(`${date}T00:00:00Z`));
}
