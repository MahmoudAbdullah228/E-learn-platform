import type { ReactNode } from 'react';
import type { TranslationParams } from '@/i18n';

export interface PolicySection {
  heading: string;
  content: ReactNode;
}

export interface PolicyContent {
  summary: string;
  sections: PolicySection[];
}

type TranslateFn = (key: string, params?: TranslationParams) => string;

export function getInstructorPolicyContent(t: TranslateFn): PolicyContent {
  return {
    summary: t('policies.instructor.summary'),
    sections: [
      {
        heading: t('policies.instructor.revenueHeading'),
        content: (
          <>
            <p>{t('policies.instructor.revenueIntro')}</p>
            <ul className="list-disc space-y-xs ps-5">
              <li>
                <strong>{t('policies.instructor.revenueStandardTitle')}</strong>{' '}
                {t('policies.instructor.revenueStandardBody')}
              </li>
              <li>
                <strong>{t('policies.instructor.revenueCouponTitle')}</strong>{' '}
                {t('policies.instructor.revenueCouponBody')}
              </li>
              <li>
                <strong>{t('policies.instructor.revenueFreeTitle')}</strong>{' '}
                {t('policies.instructor.revenueFreeBody')}
              </li>
            </ul>
          </>
        ),
      },
      {
        heading: t('policies.instructor.refundsHeading'),
        content: (
          <>
            <p>{t('policies.instructor.refundsIntro')}</p>
            <ul className="list-disc space-y-xs ps-5">
              <li>{t('policies.instructor.refundsB1')}</li>
              <li>{t('policies.instructor.refundsB2')}</li>
              <li>{t('policies.instructor.refundsB3')}</li>
            </ul>
          </>
        ),
      },
      {
        heading: t('policies.instructor.contentHeading'),
        content: (
          <ul className="list-disc space-y-xs ps-5">
            <li>{t('policies.instructor.contentB1')}</li>
            <li>{t('policies.instructor.contentB2')}</li>
            <li>{t('policies.instructor.contentB3')}</li>
          </ul>
        ),
      },
      {
        heading: t('policies.instructor.conductHeading'),
        content: (
          <ul className="list-disc space-y-xs ps-5">
            <li>{t('policies.instructor.conductB1')}</li>
            <li>{t('policies.instructor.conductB2')}</li>
            <li>{t('policies.instructor.conductB3')}</li>
          </ul>
        ),
      },
    ],
  };
}
