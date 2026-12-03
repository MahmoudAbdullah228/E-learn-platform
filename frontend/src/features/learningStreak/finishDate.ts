import { getLanguage, translate } from '@/i18n';

const formatters = {
  en: new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }),
  ar: new Intl.DateTimeFormat('ar-EG', { dateStyle: 'medium', timeZone: 'UTC' }),
};

export function estimateFinishDate(studyDate: string, remainingSeconds: number, dailyMinutes: number) {
  if (!(remainingSeconds > 0 && dailyMinutes > 0)) return null;

  // The API supplies a date in the student's study timezone. Use UTC only for calendar arithmetic.
  const date = new Date(`${studyDate}T00:00:00Z`);
  const days = Math.ceil(remainingSeconds / (dailyMinutes * 60));
  date.setUTCDate(date.getUTCDate() + days - 1);
  if (Number.isNaN(date.getTime())) return null;

  const lang = getLanguage();
  return {
    date: date.toISOString().split('T')[0],
    label: days === 1 ? translate('common.today', undefined, lang) : formatters[lang].format(date),
  };
}
