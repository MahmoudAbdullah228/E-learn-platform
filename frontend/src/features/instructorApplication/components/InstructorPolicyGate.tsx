import { Card, Checkbox } from 'antd';
import { useCallback, useEffect, useRef, useState } from 'react';
import { DashboardButton } from '@/components/dashboard';
import { getInstructorPolicyContent } from '@/features/policies/instructorPolicyContent';
import { useTranslation } from '@/i18n';

interface InstructorPolicyGateProps {
  onAccept: () => void;
}

/**
 * Requires prospective instructors to read to the end of the Instructor Policy
 * and check the agreement box before accessing the application form.
 */
export function InstructorPolicyGate({ onAccept }: InstructorPolicyGateProps) {
  const { t } = useTranslation();
  const policy = getInstructorPolicyContent(t);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [hasReachedBottom, setHasReachedBottom] = useState(false);
  const [isAgreed, setIsAgreed] = useState(false);

  const checkScrollPosition = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el || el.clientHeight === 0) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 8) {
      setHasReachedBottom(true);
    }
  }, []);

  useEffect(() => {
    checkScrollPosition();
  }, [checkScrollPosition]);

  return (
    <div className="max-w-[780px] space-y-lg">
      <div>
        <span className="text-[12px] font-bold uppercase tracking-[0.06em] text-primary">
          {t('instructor.onboardingEyebrow')}
        </span>
        <h1 className="text-[24px] font-bold text-ink mt-xxs">
          {t('instructor.policyGateTitle')}
        </h1>
        <p className="text-[14px] text-ink-secondary mt-xxs">
          {policy.summary}
        </p>
      </div>

      <Card className="rounded-xxl shadow-card border-hairline" styles={{ body: { padding: 24 } }}>
        <div
          ref={scrollContainerRef}
          onScroll={checkScrollPosition}
          data-testid="instructor-policy-scroll"
          tabIndex={0}
          aria-label={t('instructor.policyDetailsAria')}
          className="max-h-[380px] overflow-y-auto rounded-lg border border-border bg-surface-subtle p-md md:p-lg space-y-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {policy.sections.map(({ heading, content }) => (
            <section key={heading} className="space-y-xs border-b border-hairline pb-md last:border-b-0 last:pb-0">
              <h2 className="text-[17px] font-bold text-ink m-0">{heading}</h2>
              <div className="space-y-xs text-[14px] leading-relaxed text-ink-secondary">
                {content}
              </div>
            </section>
          ))}
          <p className="pt-xs text-[13px] font-semibold text-primary m-0">
            {t('instructor.endOfPolicy')}
          </p>
        </div>

        <div className="mt-lg space-y-md border-t border-hairline pt-md">
          {!hasReachedBottom && (
            <p className="text-[13px] font-medium text-ink-muted m-0">
              {t('instructor.scrollHint')}
            </p>
          )}

          <Checkbox
            checked={isAgreed}
            disabled={!hasReachedBottom}
            onChange={(e) => setIsAgreed(e.target.checked)}
            className="text-[14px] font-medium text-ink"
          >
            {t('instructor.policyAgreementCheckbox')}
          </Checkbox>

          <div>
            <DashboardButton
              variant="primary-lg"
              disabled={!isAgreed}
              onClick={onAccept}
            >
              {t('instructor.continueToApplication')}
            </DashboardButton>
          </div>
        </div>
      </Card>
    </div>
  );
}
