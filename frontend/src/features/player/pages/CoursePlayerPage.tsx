import {
  ArrowLeftOutlined,
  CheckCircleFilled,
  DownloadOutlined,
  FilePdfOutlined,
} from '@ant-design/icons';
import { Card, Tabs } from 'antd';
import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  CurriculumSection,
  DashboardButton,
  DashboardEmptyState,
  DashboardErrorState,
  DashboardSkeleton,
  ProgressBar,
  useDashboardNotify,
} from '@/components/dashboard';
import { useGetLessonPlaybackQuery } from '@/features/catalog/catalogApi';
import { libraryApi, useGetMyLearningCourseQuery, type LearningLessonDto } from '@/features/library/libraryApi';
import {
  useLazyGetAttachmentDownloadUrlQuery,
  useSetLastLessonMutation,
  useSetLessonCompletionMutation,
} from '@/features/player/playerApi';
import { useTranslation } from '@/i18n';
import { parseApiError } from '@/lib/apiError';

const MuxVideoPlayer = lazy(() =>
  import('@/components/common/MuxVideoPlayer').then((m) => ({
    default: m.MuxVideoPlayer,
  })),
);

export default function CoursePlayerPage() {
  const { courseId = '', lessonId = '' } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const watermark = useAppSelector(state => state.auth.user?.email);
  const { message } = useDashboardNotify();

  const { currentData: data, isFetching, isError, error, refetch } = useGetMyLearningCourseQuery(
    courseId,
    { skip: !courseId },
  );

  const [triggerDownload, { isFetching: isDownloading }] =
    useLazyGetAttachmentDownloadUrlQuery();
  const [setCompletion, { isLoading: isTogglingCompletion }] =
    useSetLessonCompletionMutation();
  const [setLastLesson] = useSetLastLessonMutation();

  const lastTrackedLessonRef = useRef<string | null>(null);
  const savingLessonsRef = useRef(new Set<string>());

  const payload = data?.data;

  const activeLesson: LearningLessonDto | null = useMemo(() => {
    if (!payload) return null;
    for (const sec of payload.course.sections) {
      const match = sec.lessons.find((l) => l.id === lessonId);
      if (match) return match;
    }
    for (const sec of payload.course.sections) {
      if (sec.lessons[0]) return sec.lessons[0];
    }
    return null;
  }, [lessonId, payload]);

  const canFetchPlayback = Boolean(activeLesson && activeLesson.videoStatus === 'ready');
  const {
    currentData: playbackRes,
    isFetching: isPlaybackFetching,
    isError: isPlaybackError,
    error: playbackQueryError,
    refetch: refetchPlayback,
  } = useGetLessonPlaybackQuery(activeLesson?.id ?? '', {
    skip: !canFetchPlayback,
  });

  useEffect(() => {
    if (!activeLesson || !courseId) return;
    if (lastTrackedLessonRef.current !== activeLesson.id) {
      lastTrackedLessonRef.current = activeLesson.id;
      void setLastLesson({ courseId, lessonId: activeLesson.id });
    }
  }, [activeLesson, courseId, setLastLesson]);

  if (isFetching && !payload) {
    return <DashboardSkeleton rows={8} />;
  }

  if (isError || !payload) {
    const parsed = parseApiError(error, t('student.courseNotAvailable'));
    return (
      <DashboardErrorState
        title={parsed.status === 404 ? t('student.courseNotAvailable') : t('student.unableToOpenPlayer')}
        message={
          parsed.status === 404
            ? t('student.courseNotEnrolled')
            : parsed.message
        }
        onRetry={
          parsed.status === 404 ? () => navigate('/app/my-courses') : () => refetch()
        }
        retryLabel={parsed.status === 404 ? t('student.backToMyCourses') : t('common.retry')}
      />
    );
  }

  const { course, progress } = payload;

  if (!activeLesson) {
    return (
      <DashboardEmptyState
        title={t('student.noLessonsFound')}
        actionLabel={t('student.backToMyCourses')}
        onAction={() => navigate('/app/my-courses')}
      />
    );
  }

  const playbackCreds = playbackRes?.data ?? null;
  const playbackErrorMsg = (() => {
    if (activeLesson.videoStatus === 'unavailable') {
      return t('student.videoCurrentlyUnavailable');
    }
    if (activeLesson.videoStatus !== 'ready') {
      return t('student.videoNotReady');
    }
    if (!isPlaybackError) return null;
    const parsed = parseApiError(playbackQueryError);
    if (parsed.code === 'PLAYBACK_PREPARING' || parsed.status === 503) {
      return t('student.videoPreparing');
    }
    if (parsed.status === 429 && parsed.retryAfterSeconds) {
      return t('student.playbackRateLimit', { seconds: parsed.retryAfterSeconds });
    }
    return parsed.message;
  })();

  const saveCompletion = async (completed: boolean) => {
    const lessonId = activeLesson.id;
    if (savingLessonsRef.current.has(lessonId) || activeLesson.completed === completed) return;
    savingLessonsRef.current.add(lessonId);
    try {
      const { data: updated } = await setCompletion({
        courseId: course.id,
        lessonId,
        completed,
      }).unwrap();
      dispatch(libraryApi.util.updateQueryData('getMyLearningCourse', course.id, (draft) => {
        draft.data.progress = updated.progress;
        draft.data.enrollment = updated.enrollment;
        for (const section of draft.data.course.sections) {
          const lesson = section.lessons.find(item => item.id === lessonId);
          if (!lesson) continue;
          lesson.completed = updated.lessonProgress.completed;
          lesson.completedAt = updated.lessonProgress.completedAt;
          break;
        }
      }));
      void message.success(completed ? t('student.lessonCompletedToast') : t('student.lessonIncompleteToast'));
    } catch (err) {
      const parsed = parseApiError(err);
      void message.error(
        parsed.status === 429 && parsed.retryAfterSeconds
          ? t('student.tooManyUpdatesWait', { seconds: parsed.retryAfterSeconds })
          : parsed.message,
      );
    } finally {
      savingLessonsRef.current.delete(lessonId);
    }
  };

  const handleDownloadAttachment = async (assetId: string) => {
    try {
      const res = await triggerDownload({
        lessonId: activeLesson.id,
        assetId,
      }).unwrap();
      // Open temporary signed URL directly; never persist or log it.
      window.open(res.data.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      const parsed = parseApiError(err);
      void message.error(
        parsed.status === 429 && parsed.retryAfterSeconds
          ? t('student.downloadRateLimit', { seconds: parsed.retryAfterSeconds })
          : parsed.message,
      );
    }
  };

  return (
    <div className="space-y-lg">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-md">
        <div className="space-y-xxs min-w-0">
          <Link
            to={`/app/my-courses/${course.id}`}
            className="inline-flex items-center gap-xs text-[13px] font-semibold text-primary hover:text-primary-light"
          >
            <ArrowLeftOutlined className="rtl:rotate-180" />
            <span>{course.title}</span>
          </Link>
          <h1 className="text-[20px] font-bold text-ink m-0 truncate">
            {activeLesson.title}
          </h1>
        </div>

        <DashboardButton
          variant={activeLesson.completed ? 'outline' : 'primary'}
          loading={isTogglingCompletion}
          icon={activeLesson.completed ? <CheckCircleFilled /> : undefined}
          onClick={() => void saveCompletion(!activeLesson.completed)}
        >
          {activeLesson.completed ? t('student.completed') : t('student.markAsComplete')}
        </DashboardButton>
      </div>

      {/* Main grid: Video + tabs left, curriculum sidebar right */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg items-start">
        <div className="lg:col-span-2 space-y-lg">
          {isPlaybackFetching && !playbackCreds ? (
            <div className="aspect-video w-full rounded-lg bg-video-black flex items-center justify-center text-on-primary text-[14px]">
              {t('student.loadingVideo')}
            </div>
          ) : playbackErrorMsg ? (
            <DashboardErrorState
              title={t('student.videoPlaybackUnavailable')}
              message={playbackErrorMsg}
              onRetry={
                activeLesson.videoStatus === 'ready'
                  ? () => void refetchPlayback()
                  : undefined
              }
            />
          ) : playbackCreds ? (
            <Suspense
              fallback={
                <div className="aspect-video w-full rounded-lg bg-video-black" />
              }
            >
              <MuxVideoPlayer
                watermark={watermark}
                key={activeLesson.id}
                {...playbackCreds}
                title={activeLesson.title}
                onEnded={() => void saveCompletion(true)}
                onRenewToken={() => void refetchPlayback()}
              />
            </Suspense>
          ) : (
            <div className="aspect-video w-full rounded-lg bg-video-black flex items-center justify-center text-on-primary/70 text-[14px]">
              {t('student.noVideoAttached')}
            </div>
          )}

          <Card className="rounded-lg shadow-card border-hairline">
            <Tabs
              items={[
                {
                  key: 'overview',
                  label: t('student.overview'),
                  children: activeLesson.description ? (
                    <p className="text-[14px] leading-[1.6] text-ink-secondary whitespace-pre-line m-0">
                      {activeLesson.description}
                    </p>
                  ) : (
                    <p className="text-[14px] text-ink-muted m-0">
                      {t('student.noLessonNotes')}
                    </p>
                  ),
                },
                {
                  key: 'resources',
                  label: t('student.resourcesCount', { count: activeLesson.attachments.length }),
                  children:
                    activeLesson.attachments.length === 0 ? (
                      <p className="text-[14px] text-ink-muted m-0">
                        {t('student.noResources')}
                      </p>
                    ) : (
                      <div className="space-y-xs">
                        {activeLesson.attachments.map((assetId, idx) => (
                          <div
                            key={assetId}
                            className="flex items-center justify-between gap-md rounded-lg border border-border bg-surface px-md py-sm"
                          >
                            <div className="flex items-center gap-sm min-w-0">
                              <div className="h-9 w-9 rounded-md bg-tint-rose text-error flex items-center justify-center shrink-0">
                                <FilePdfOutlined />
                              </div>
                              <div className="min-w-0">
                                <p className="text-[14px] font-semibold text-ink m-0 truncate">
                                  {t('student.lessonResourceTitle', { index: idx + 1 })}
                                </p>
                                <p className="text-[12px] text-ink-muted m-0">
                                  {t('student.signedDownloadNote')}
                                </p>
                              </div>
                            </div>
                            <DashboardButton
                              variant="outline"
                              size="small"
                              loading={isDownloading}
                              icon={<DownloadOutlined />}
                              onClick={() => handleDownloadAttachment(assetId)}
                            >
                              {t('student.download')}
                            </DashboardButton>
                          </div>
                        ))}
                      </div>
                    ),
                },
              ]}
            />
          </Card>
        </div>

        {/* Curriculum sidebar */}
        <aside className="space-y-md">
          <Card className="rounded-lg shadow-card border-hairline" styles={{ body: { padding: 16 } }}>
            <ProgressBar
              percent={progress.percentage}
              completedCount={progress.completedLessons}
              totalCount={progress.totalLessons}
            />
          </Card>

          <div className="space-y-sm">
            {course.sections.map((section) => (
              <CurriculumSection
                key={section.id}
                title={section.title}
                lessons={section.lessons.map((lesson) => ({
                  id: lesson.id,
                  title: lesson.title,
                  durationSeconds: lesson.durationSeconds,
                  hasAttachment: lesson.attachments.length > 0,
                  state:
                    lesson.id === activeLesson.id
                      ? 'current'
                      : lesson.completed
                        ? 'completed'
                        : 'future',
                }))}
                onSelectLesson={(lesson) =>
                  navigate(`/app/my-courses/${course.id}/learn/${lesson.id}`)
                }
              />
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
