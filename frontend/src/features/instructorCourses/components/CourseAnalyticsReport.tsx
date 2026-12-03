import { Activity, ChartNoAxesCombined, Flag, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from '@/i18n';
import type { CourseAnalyticsDto, LessonAnalyticsDto } from '../instructorAnalyticsApi';

const count = new Intl.NumberFormat('en');
const percent = (value: number | null) => value === null ? '—' : `${value}%`;
const lessonsPerPage = 6;
const pageButtonClass = 'min-h-11 rounded-lg border border-border bg-white px-3 text-sm font-semibold text-teal-900 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-teal-700 disabled:opacity-50 disabled:hover:bg-white';

function LessonRow({ lesson, startedLearners, minimumTransitionLearners }: {
  lesson: LessonAnalyticsDto;
  startedLearners: number;
  minimumTransitionLearners: number;
}) {
  const { t } = useTranslation();
  const { completionPercent, transition } = lesson;

  return (
    <li className="grid min-w-0 gap-3 px-4 py-4 sm:px-5 xl:grid-cols-[1.1fr_1fr_1fr] xl:items-center xl:gap-5">
      <div className="min-w-0">
        <p className="text-xs text-ink-nav [overflow-wrap:anywhere]">{lesson.sectionTitle}</p>
        <p className="mt-1 text-sm font-bold text-ink [overflow-wrap:anywhere]">{lesson.title}</p>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs text-ink-nav">
          <span>{t('instructor.completedOfStarted', { completed: count.format(lesson.completedLearners), started: count.format(startedLearners) })}</span>
          <span className="font-bold text-teal-900 tabular-nums">{percent(completionPercent)}</span>
        </div>
        {completionPercent !== null && (
          <progress aria-label={`${lesson.title} completion`} max={100} value={completionPercent}
            className="mt-2 block h-2 w-full appearance-none overflow-hidden rounded-full bg-teal-50 [&::-moz-progress-bar]:bg-teal-700 [&::-webkit-progress-bar]:bg-teal-50 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-teal-700" />
        )}
      </div>
      <div className="min-w-0 text-xs text-ink-nav">
        {transition?.reviewSuggested && (
          <span className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 font-bold text-amber-950">
            <Flag aria-hidden="true" className="size-3.5" /> {t('instructor.reviewThisLesson')}
          </span>
        )}
        {transition ? (
          <p>
            {transition.eligibleLearners > 0
              ? t('instructor.continuedRate', {
                  advanced: count.format(transition.advancedLearners),
                  eligible: count.format(transition.eligibleLearners),
                  rate: percent(transition.ratePercent),
                })
              : t('instructor.noEligibleLearners')}
            {transition.eligibleLearners > 0 && transition.eligibleLearners < minimumTransitionLearners && t('instructor.smallSample')}
          </p>
        ) : <p>{t('instructor.firstLesson')}</p>}
      </div>
    </li>
  );
}

export function CourseAnalyticsReport({ analytics }: { analytics: CourseAnalyticsDto }) {
  const { t } = useTranslation();
  const { policy, summary, lessons } = analytics;
  const [selectedPage, setSelectedPage] = useState(1);
  const totalPages = Math.ceil(lessons.length / lessonsPerPage);
  const page = Math.min(selectedPage, Math.max(1, totalPages));
  const start = (page - 1) * lessonsPerPage;
  const end = Math.min(start + lessonsPerPage, lessons.length);
  const metrics = [
    { label: t('instructor.startedTheCourse'), value: count.format(summary.startedLearners), Icon: Users },
    { label: t('instructor.activeLastDays', { days: policy.activityDays }), value: count.format(summary.activeLearners), Icon: Activity },
    { label: t('instructor.averageProgress'), value: percent(summary.averageProgressPercent), Icon: ChartNoAxesCombined },
  ];

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <dl className="grid gap-3 sm:grid-cols-3">
        {metrics.map(({ label, value, Icon }) => (
          <div key={label} className="flex items-start gap-3 rounded-xl border border-teal-100 bg-teal-50/60 p-3 sm:flex-col">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white text-teal-800">
              <Icon aria-hidden="true" className="size-4" />
            </span>
            <div>
              <dt className="text-xs font-semibold text-ink-nav">{label}</dt>
              <dd className="mt-1 text-xl font-bold leading-none text-ink tabular-nums">{value}</dd>
            </div>
          </div>
        ))}
      </dl>

      {lessons.length > 0 ? (
        <div>
          <h3 id="lesson-completion-heading" className="text-base font-bold text-ink">{t('instructor.lessonCompletion')}</h3>
          <p className="mt-1 text-sm leading-6 text-ink-nav">
            {t('instructor.lessonCompletionDesc', {
              transitionDays: policy.transitionDays,
              reviewBelowPercent: policy.reviewBelowPercent,
              minLearners: policy.minimumTransitionLearners,
            })}
          </p>
          {summary.startedLearners === 0 && <p className="mt-2 text-sm font-semibold text-ink-nav">{t('instructor.noLearnersCompleted')}</p>}
          {totalPages > 1 && (
            <nav aria-label={t('instructor.lessonPagesAria')} className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <p role="status" className="text-sm text-ink-nav tabular-nums">
                {start + 1 === end
                  ? t('instructor.singleLessonOf', { index: count.format(end), total: count.format(lessons.length) })
                  : t('instructor.lessonRangeOf', { start: count.format(start + 1), end: count.format(end), total: count.format(lessons.length) })}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={pageButtonClass} disabled={page === 1}
                  onClick={() => setSelectedPage(page - 1)}>{t('common.previous')}</button>
                <button type="button" className={pageButtonClass} disabled={page === totalPages}
                  onClick={() => setSelectedPage(page + 1)}>{t('common.next')}</button>
              </div>
            </nav>
          )}
          <div className="mt-4 overflow-hidden rounded-xl border border-border">
            <div aria-hidden="true" className="hidden grid-cols-[1.1fr_1fr_1fr] gap-5 bg-surface-muted px-5 py-2.5 text-xs font-bold text-ink-nav xl:grid">
              <span>{t('instructor.colLesson')}</span><span>{t('instructor.colCompletion')}</span><span>{t('instructor.colFromPrevious')}</span>
            </div>
            <ol start={start + 1} aria-labelledby="lesson-completion-heading" className="divide-y divide-border">
              {lessons.slice(start, end).map(lesson => <LessonRow key={lesson.lessonId} lesson={lesson} startedLearners={summary.startedLearners}
                minimumTransitionLearners={policy.minimumTransitionLearners} />)}
            </ol>
          </div>
        </div>
      ) : <p className="text-sm text-ink-nav">{t('instructor.courseHasNoLessons')}</p>}
    </div>
  );
}
