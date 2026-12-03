import { BookOpen, CheckCircle2, ChevronRight, Globe, Layers, ShieldCheck } from 'lucide-react';
import { skipToken } from '@reduxjs/toolkit/query';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAppSelector } from '@/app/hooks';
import {
  CategoryTag,
  InstructorCard,
  PublicCurriculumOutline,
  PublicErrorStateCard,
  PublicInput,
  PublicModal,
  PublicSkeleton,
  PurchaseCard,
  usePublicToast,
  type PublicOutlineLesson,
} from '@/components/public';
import {
  useGetCourseBySlugQuery,
  useLazyGetLessonPlaybackQuery,
  type PlaybackCredentials,
} from '@/features/catalog/catalogApi';
import { useRefreshSessionMutation } from '@/features/auth/authApi';
import {
  useEnrollFreeCourseMutation,
  useListCheckoutPaymentMethodsQuery,
  useQuoteCourseCouponQuery,
  useStartCourseCheckoutMutation,
  type PaymentMarket,
} from '@/features/checkout/checkoutApi';
import { CourseCouponField } from '@/features/checkout/CourseCouponField';
import { CheckoutPaymentMethods } from '@/features/checkout/CheckoutPaymentMethods';
import { useGetMyCourseEnrollmentQuery } from '@/features/library/libraryApi';
import { REFUND_POLICY_PATH } from '@/features/policies/policyLinks';
import { CourseSaveButton } from '@/features/wishlist/CourseSaveButton';
import { useCourseSaveStatuses } from '@/features/wishlist/wishlistApi';
import { useTranslation } from '@/i18n';
import { parseApiError } from '@/lib/apiError';
import { formatDuration } from '@/lib/formatters';
import { useCooldown } from '@/lib/useCooldown';

const MuxVideoPlayer = lazy(() =>
  import('@/components/common/MuxVideoPlayer').then((m) => ({
    default: m.MuxVideoPlayer,
  })),
);

export const PENDING_ORDER_STORAGE_KEY = 'pathly_pending_order_id';

export function CourseDetailsPage() {
  const { t } = useTranslation();
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sharedCode = (searchParams.get('coupon') ?? '').trim().toUpperCase();
  const { showToast } = usePublicToast();
  const { user, status: authStatus } = useAppSelector((state) => state.auth);
  const { secondsLeft, isCoolingDown, startCooldown } = useCooldown();
  const [refreshSession] = useRefreshSessionMutation();
  const attemptedSessionRestore = useRef(false);

  useEffect(() => {
    if (authStatus !== 'idle' || attemptedSessionRestore.current) return;
    attemptedSessionRestore.current = true;
    void refreshSession();
  }, [authStatus, refreshSession]);

  const { currentData: data, isFetching, isError, error, refetch } = useGetCourseBySlugQuery(slug, {
    skip: !slug,
  });

  const [triggerPlayback, { isFetching: isPlaybackLoading }] =
    useLazyGetLessonPlaybackQuery();
  const [startCheckout, { isLoading: isCheckoutLoading }] =
    useStartCourseCheckoutMutation();
  const [enrollFree, { isLoading: isEnrolling }] = useEnrollFreeCourseMutation();
  const [couponSelection, setCouponSelection] = useState<{ scope: string; code: string | null }>();
  const [couponCheckoutError, setCouponCheckoutError] = useState<{ scope: string; message: string }>();

  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewLesson, setPreviewLesson] = useState<PublicOutlineLesson | null>(null);
  const [playbackCreds, setPlaybackCreds] = useState<PlaybackCredentials | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const course = data?.data?.course;
  const courseId = course?.id;
  const enrollmentQuery = useGetMyCourseEnrollmentQuery(
    courseId && user?.roles.includes('student') ? { courseId, studentId: user.id } : skipToken,
    { refetchOnMountOrArgChange: true, refetchOnFocus: true },
  );
  const enrollment = enrollmentQuery.currentData?.data.enrolled;
  const checkingAccess = (!user && authStatus !== 'unauthenticated') || enrollmentQuery.isFetching;
  const accessUnavailable = !checkingAccess && !enrollmentQuery.isUninitialized
    && (enrollmentQuery.isError || typeof enrollment !== 'boolean');
  const isEnrolled = !checkingAccess && !accessUnavailable && enrollment === true;
  const showCheckout = !checkingAccess && !accessUnavailable && !isEnrolled;
  const paymentMethods = useListCheckoutPaymentMethodsQuery(undefined, { skip: !showCheckout || !course?.priceMinor }).currentData?.data.methods;
  const [selectedMarket, setSelectedMarket] = useState<PaymentMarket | undefined>(() => {
    const market = searchParams.get('payment');
    return market === 'egypt' || market === 'international' ? market : undefined;
  });
  const [phoneNumber, setPhoneNumber] = useState('');
  const enabledMethods = paymentMethods?.filter(method => method.available) ?? [];
  const paymentMarket = selectedMarket ?? (enabledMethods.length === 1 ? enabledMethods[0].market : undefined);
  const marketUnavailable = Boolean(paymentMethods && !paymentMethods.some(method => method.market === paymentMarket && method.available));
  const wishlist = useCourseSaveStatuses(course ? [course] : []);
  const couponScope = `${user?.id ?? ''}:${courseId ?? ''}:${sharedCode}`;
  const canApplyCoupon = Boolean(showCheckout && course?.priceMinor && user?.roles.includes('student'));
  const selectedCode = couponSelection?.scope === couponScope ? couponSelection.code : sharedCode;
  const couponQuery = useQuoteCourseCouponQuery(
    courseId && canApplyCoupon && selectedCode ? { courseId, code: selectedCode } : skipToken,
    { refetchOnMountOrArgChange: true },
  );
  const isQuoting = couponQuery.isFetching;
  const activeCoupon = !isQuoting && !couponQuery.isError ? couponQuery.currentData?.data.quote : undefined;
  const couponError = couponQuery.isError ? parseApiError(couponQuery.error, t('public.unableToApplyCode')).message
    : couponCheckoutError?.scope === couponScope ? couponCheckoutError.message : undefined;

  if (isFetching && !course) {
    return (
      <div className="mx-auto max-w-[1200px] px-md md:px-xxl py-xxl space-y-xl">
        <PublicSkeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-xl">
          <div className="lg:col-span-2 space-y-lg">
            <PublicSkeleton className="h-56 rounded-xxl" />
            <PublicSkeleton className="h-72 rounded-xxl" />
          </div>
          <PublicSkeleton className="h-96 rounded-xxl" />
        </div>
      </div>
    );
  }

  if (isError || !course) {
    const parsed = parseApiError(error, t('public.courseWasNotFound'));
    return (
      <div className="mx-auto max-w-[720px] px-md py-section">
        <PublicErrorStateCard
          title={parsed.status === 404 ? t('public.courseNotFound') : t('public.unableToLoadCourse')}
          message={parsed.message}
          onRetry={parsed.status === 404 ? () => navigate('/courses') : () => refetch()}
          retryLabel={parsed.status === 404 ? t('public.browseCourses') : t('common.retry')}
        />
      </div>
    );
  }

  const firstPreviewLesson: PublicOutlineLesson | null = (() => {
    for (const sec of course.sections) {
      const found = sec.lessons.find((l) => l.isPreview);
      if (found) return found;
    }
    return null;
  })();
  const signInToPurchase = (code = sharedCode) => {
    const params = new URLSearchParams();
    if (code) params.set('coupon', code);
    if (selectedMarket) params.set('payment', selectedMarket);
    const redirect = `/courses/${course.slug}${params.size ? `?${params}` : ''}`;
    navigate(`/login?redirect=${encodeURIComponent(redirect)}`);
  };
  const selectCoupon = (code: string | null) => {
    setCouponCheckoutError(undefined);
    if (code && code === selectedCode && canApplyCoupon) void couponQuery.refetch();
    else setCouponSelection({ scope: couponScope, code });
  };

  const loadPreviewPlayback = async (lesson: PublicOutlineLesson) => {
    if (!lesson.isPreview) {
      showToast(t('public.lessonRequiresEnrollment'), 'info');
      return;
    }

    setPreviewLesson(lesson);
    setPlaybackCreds(null);
    setPlaybackError(null);
    setPreviewModalOpen(true);

    try {
      const res = await triggerPlayback(lesson.id).unwrap();
      setPlaybackCreds(res.data);
    } catch (err) {
      const parsed = parseApiError(err);
      if (parsed.code === 'PLAYBACK_PREPARING' || parsed.status === 503) {
        setPlaybackError(t('public.previewPreparing'));
      } else if (parsed.status === 429 && parsed.retryAfterSeconds) {
        setPlaybackError(
          t('public.tooManyPreviewRequests', { seconds: parsed.retryAfterSeconds }),
        );
      } else {
        setPlaybackError(parsed.message);
      }
    }
  };

  const handlePrimaryPurchaseCta = async () => {
    if (checkingAccess) return;
    if (accessUnavailable) {
      void enrollmentQuery.refetch();
      return;
    }
    if (isEnrolled) {
      navigate(`/app/my-courses/${course.id}`);
      return;
    }
    if (!user) {
      signInToPurchase();
      return;
    }

    if (course.priceMinor === 0) {
      try {
        await enrollFree(course.id).unwrap();
        showToast(t('public.enrolledSuccessToast'), 'success');
        navigate(`/app/my-courses/${course.id}`);
      } catch (err) {
        const parsed = parseApiError(err);
        if (parsed.status === 429) {
          startCooldown(parsed.retryAfterSeconds ?? 60);
        }
        showToast(parsed.message, 'error');
      }
      return;
    }

    const mobile = phoneNumber.trim();
    if (paymentMarket === 'egypt' && !/^(?:\+20|0)1[0125]\d{8}$/.test(mobile)) {
      showToast(t('public.invalidEgyptianPhone'), 'error');
      return;
    }
    try {
      const res = await startCheckout({ courseId: course.id, coupon: activeCoupon, paymentMarket,
        phoneNumber: paymentMarket === 'egypt' ? mobile : undefined }).unwrap();
      try {
        sessionStorage.setItem(PENDING_ORDER_STORAGE_KEY, res.data.order.id);
      } catch {
        // Ignore storage errors if blocked
      }
      window.location.assign(res.data.checkoutUrl);
    } catch (err) {
      const parsed = parseApiError(err);
      if (parsed.code === 'COUPON_PRICE_CHANGED') {
        setCouponSelection({ scope: couponScope, code: null });
        setCouponCheckoutError({ scope: couponScope, message: parsed.message });
      }
      if (parsed.status === 429) {
        startCooldown(parsed.retryAfterSeconds ?? 60);
      }
      if (parsed.code === 'COURSE_ALREADY_ENROLLED' && !enrollmentQuery.isUninitialized) {
        const refreshed = await enrollmentQuery.refetch();
        if (refreshed.data?.data.enrolled === true) {
          navigate(`/app/my-courses/${course.id}`);
        } else {
          showToast(t('public.alreadyEnrolledOrderHint'), 'info');
        }
      } else if (parsed.code === 'PAYMENT_PENDING') {
        showToast(t('public.paymentPendingHint'), 'info');
      } else if (parsed.code === 'CHECKOUT_PROVIDER_MISMATCH') {
        const originalMarket = paymentMarket === 'egypt' ? 'international' : 'egypt';
        const originalProvider = originalMarket === 'egypt' ? 'Paymob' : 'Stripe';
        setSelectedMarket(originalMarket);
        showToast(t('public.checkoutProviderMismatch', { provider: originalProvider }), 'info');
      } else if (parsed.code === 'PAYMENT_RECONCILIATION_REQUIRED') {
        showToast(t('public.reconciliationRequired'), 'error');
      } else {
        showToast(parsed.message, 'error');
      }
    }
  };

  const levelLabels: Record<string, string> = {
    beginner: t('public.beginner'),
    intermediate: t('public.intermediate'),
    advanced: t('public.advanced'),
    all_levels: t('public.allLevels'),
  };

  const languageLabels: Record<string, string> = {
    ar: t('public.arabic'),
    en: t('public.english'),
  };

  const durationText =
    course.totalDurationSeconds === null
      ? t('common.durationUnavailable')
      : formatDuration(course.totalDurationSeconds);

  const purchaseLabel = isCoolingDown
    ? t('common.pleaseWait', { seconds: secondsLeft })
    : course.priceMinor === 0
      ? t('public.enrollForFree')
      : t('public.purchaseCourse');
  const ctaLabel = checkingAccess ? t('public.checkingAccess')
    : accessUnavailable ? t('public.retryAccessCheck')
      : isEnrolled ? t('public.continueLearning') : purchaseLabel;

  return (
    <div className="mx-auto max-w-[1200px] px-md md:px-xxl py-xxl space-y-xl">
      {/* Breadcrumb */}
      <nav aria-label={t('public.breadcrumbAria')} className="flex items-center gap-xs text-[13px] text-ink-muted flex-wrap">
        <Link to="/" className="hover:text-primary transition-colors">
          {t('nav.home')}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
        <Link to="/courses" className="hover:text-primary transition-colors">
          {t('nav.courses')}
        </Link>
        {course.category && (
          <>
            <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
            <Link
              to={`/courses?categoryId=${encodeURIComponent(course.category.id)}`}
              className="hover:text-primary transition-colors"
            >
              {course.category.name}
            </Link>
          </>
        )}
        <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
        <span className="text-ink font-medium truncate max-w-[260px]">{course.title}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-xl items-start">
        {/* Main column */}
        <div className="lg:col-span-2 space-y-xl">
          <section className="bg-surface rounded-xxl p-lg sm:p-xxl shadow-card border border-hairline space-y-md">
            <div className="flex items-start justify-between gap-sm">
              <div className="flex min-w-0 flex-wrap items-center gap-xs">
                {course.category && <CategoryTag>{course.category.name}</CategoryTag>}
                {course.level && (
                  <CategoryTag>{levelLabels[course.level] ?? course.level}</CategoryTag>
                )}
                {course.language && (
                  <CategoryTag>{languageLabels[course.language] ?? course.language}</CategoryTag>
                )}
              </div>
              <CourseSaveButton courseId={course.id} title={course.title} saved={wishlist.saved.has(course.id)}
                loading={wishlist.loading} tone="dashboard" />
            </div>

            <h1 className="text-[32px] font-bold leading-[1.25] text-ink">
              {course.title}
            </h1>

            {course.shortDescription && (
              <p className="text-[16px] leading-[1.6] text-ink-secondary">
                {course.shortDescription}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-lg pt-xs text-[13px] text-ink-muted border-t border-hairline">
              <span className="inline-flex items-center gap-xs">
                <Layers className="h-4 w-4 text-primary" />
                {course.sectionCount} {course.sectionCount === 1 ? t('common.sectionSingular') : t('common.sectionPlural')} •{' '}
                {course.lessonCount} {course.lessonCount === 1 ? t('common.lessonSingular') : t('common.lessonPlural')}
              </span>
              <span className="inline-flex items-center gap-xs">
                <BookOpen className="h-4 w-4 text-primary" />
                {durationText}
              </span>
              {course.language && (
                <span className="inline-flex items-center gap-xs">
                  <Globe className="h-4 w-4 text-primary" />
                  {languageLabels[course.language] ?? course.language}
                </span>
              )}
            </div>

            {course.unknownDurationCount > 0 && (
              <p className="text-[12px] text-ink-muted">
                {course.unknownDurationCount === 1
                  ? t('public.unknownDurationSingular', { count: course.unknownDurationCount })
                  : t('public.unknownDurationPlural', { count: course.unknownDurationCount })}
              </p>
            )}
          </section>

          {course.learningOutcomes.length > 0 && (
            <section className="bg-surface rounded-xxl p-xxl shadow-card border border-hairline space-y-md">
              <h2 className="text-[20px] font-bold text-ink">{t('public.whatYouWillLearn')}</h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
                {course.learningOutcomes.map((outcome) => (
                  <li key={outcome} className="flex items-start gap-sm text-[14px] text-ink">
                    <CheckCircle2 className="h-4 w-4 text-primary-soft shrink-0 mt-1" />
                    <span>{outcome}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {course.requirements.length > 0 && (
            <section className="bg-surface rounded-xxl p-xxl shadow-card border border-hairline space-y-md">
              <h2 className="text-[20px] font-bold text-ink">{t('public.prerequisites')}</h2>
              <ul className="list-disc ps-lg space-y-xs text-[14px] text-ink-secondary">
                {course.requirements.map((req) => (
                  <li key={req}>{req}</li>
                ))}
              </ul>
            </section>
          )}

          <section className="bg-surface rounded-xxl p-xxl shadow-card border border-hairline space-y-md">
            <h2 className="text-[20px] font-bold text-ink">{t('public.aboutThisCourse')}</h2>
            <div className="text-[14px] leading-[1.7] text-ink-secondary whitespace-pre-line wrap-anywhere">
              {course.description}
            </div>
          </section>

          <section className="bg-surface rounded-xxl p-xxl shadow-card border border-hairline space-y-md">
            <div className="flex flex-wrap items-center justify-between gap-xs">
              <h2 className="text-[24px] font-bold text-ink">{t('public.courseCurriculum')}</h2>
              <span className="text-[13px] text-ink-muted">
                {course.sectionCount} {course.sectionCount === 1 ? t('common.sectionSingular') : t('common.sectionPlural')} •{' '}
                {course.lessonCount} {course.lessonCount === 1 ? t('common.lessonSingular') : t('common.lessonPlural')} • {durationText}
              </span>
            </div>
            <PublicCurriculumOutline
              sections={course.sections}
              onPreviewLesson={loadPreviewPlayback}
            />
          </section>

          {course.instructor && (
            <section className="space-y-sm">
              <h2 className="text-[20px] font-bold text-ink">{t('public.yourInstructor')}</h2>
              <InstructorCard
                instructorId={course.instructor.id}
                name={course.instructor.name}
                avatarUrl={course.instructor.avatarUrl}
                expertise={course.instructor.expertise}
                bio={course.instructor.bio}
              />
            </section>
          )}
        </div>

        {/* Sticky Purchase Card */}
        <div className="lg:sticky lg:top-24">
          <PurchaseCard
            priceMinor={showCheckout ? activeCoupon?.amountMinor ?? course.priceMinor : undefined}
            originalPriceMinor={activeCoupon?.originalAmountMinor}
            pricingExtra={showCheckout && course.priceMinor > 0 ? (
              <>
                {(!user || canApplyCoupon) && <CourseCouponField key={couponScope} initialCode={sharedCode} quote={activeCoupon}
                  error={couponError} disabled={isQuoting || isCheckoutLoading}
                  onClear={() => selectCoupon(null)}
                  onApply={code => user ? selectCoupon(code) : signInToPurchase(code)} />}
                {paymentMethods && <CheckoutPaymentMethods methods={paymentMethods} value={paymentMarket}
                  disabled={isCheckoutLoading} onChange={setSelectedMarket} />}
                {paymentMarket === 'egypt' && !marketUnavailable && user && (
                  <PublicInput label={t('public.egyptianMobileLabel')} type="tel" autoComplete="tel"
                    placeholder="01XXXXXXXXX" value={phoneNumber} disabled={isCheckoutLoading}
                    onChange={event => setPhoneNumber(event.target.value)} />
                )}
              </>
            ) : undefined}
            coverUrl={course.coverUrl}
            courseTitle={course.title}
            ctaLabel={ctaLabel}
            ctaLoading={checkingAccess || isCheckoutLoading || isEnrolling}
            ctaDisabled={showCheckout && (isCoolingDown || isQuoting || Boolean(course.priceMinor && marketUnavailable))}
            onCtaClick={handlePrimaryPurchaseCta}
            termsText={isEnrolled ? t('public.enrolledBanner')
              : accessUnavailable ? t('public.accessCheckFailed') : undefined}
            footerExtra={course.priceMinor > 0 ? (
              <Link to={REFUND_POLICY_PATH} className="flex items-center justify-center gap-xs rounded-md bg-primary-wash px-sm py-xs text-center text-[13px] font-semibold text-primary hover:underline">
                <ShieldCheck aria-hidden="true" className="h-4 w-4 shrink-0" />
                {t('public.refundPolicyBadge')}
              </Link>
            ) : undefined}
            hasPreview={Boolean(firstPreviewLesson)}
            onPreviewClick={
              firstPreviewLesson
                ? () => loadPreviewPlayback(firstPreviewLesson)
                : undefined
            }
          />
        </div>
      </div>

      {/* Preview playback modal */}
      <PublicModal
        open={previewModalOpen}
        onOpenChange={setPreviewModalOpen}
        title={previewLesson ? t('public.previewTitle', { title: previewLesson.title }) : t('public.coursePreview')}
        maxWidthClass="max-w-[760px]"
      >
        {isPlaybackLoading && !playbackCreds ? (
          <PublicSkeleton className="aspect-video w-full rounded-lg" />
        ) : playbackError ? (
          <PublicErrorStateCard
            message={playbackError}
            onRetry={
              previewLesson ? () => loadPreviewPlayback(previewLesson) : undefined
            }
          />
        ) : playbackCreds ? (
          <Suspense fallback={<PublicSkeleton className="aspect-video w-full rounded-lg" />}>
            <MuxVideoPlayer
              key={previewLesson?.id}
              {...playbackCreds}
              title={previewLesson?.title}
              onRenewToken={() => {
                if (previewLesson) {
                  void triggerPlayback(previewLesson.id).unwrap()
                    .then(response => setPlaybackCreds(current => current === playbackCreds ? response.data : current))
                    .catch(() => {});
                }
              }}
            />
          </Suspense>
        ) : null}
      </PublicModal>
    </div>
  );
}
