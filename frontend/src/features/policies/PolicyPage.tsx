import { useEffect, useRef } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useTranslation, type TranslationParams } from '@/i18n';
import { cn } from '@/lib/cn';
import { getInstructorPolicyContent, type PolicyContent } from './instructorPolicyContent';
import { POLICY_LINKS, type PolicyId } from './policyLinks';

const linkClass = 'font-semibold text-primary underline underline-offset-4 hover:text-primary-light';
const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL?.trim();

function SupportLink({ subject }: { subject: string }) {
  const { t } = useTranslation();
  if (!supportEmail || !/^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(supportEmail)) {
    return <p>{t('policies.supportUnavailable')}</p>;
  }

  return (
    <a className={linkClass} href={`mailto:${encodeURIComponent(supportEmail).replace('%40', '@')}?subject=${encodeURIComponent(subject)}`}>
      {t('policies.emailSupport')}
    </a>
  );
}

function buildPolicies(t: (key: string, params?: TranslationParams) => string): Record<PolicyId, PolicyContent> {
  return {
    refund: {
      summary: t('policies.refund.summary'),
      sections: [
        {
          heading: t('policies.refund.eligibilityHeading'),
          content: (
            <div className="space-y-sm">
              <p>{t('policies.refund.eligibilityP1')}</p>
              <p>
                <strong>{t('policies.refund.eligibilityLimitLabel')}</strong>{' '}
                {t('policies.refund.eligibilityLimitText')}
              </p>
            </div>
          ),
        },
        {
          heading: t('policies.refund.howToHeading'),
          content: (
            <>
              <p>
                {t('policies.refund.howToBeforeLink')}
                <Link className={linkClass} to="/app/orders">
                  {t('nav.orderHistory')}
                </Link>
                {t('policies.refund.howToAfterLink')}
              </p>
              <SupportLink subject="Course refund request" />
            </>
          ),
        },
        {
          heading: t('policies.refund.accessHeading'),
          content: <p>{t('policies.refund.accessText')}</p>,
        },
      ],
    },
    terms: {
      summary: t('policies.terms.summary'),
      sections: [
        {
          heading: t('policies.terms.accountHeading'),
          content: <p>{t('policies.terms.accountText')}</p>,
        },
        {
          heading: t('policies.terms.materialsHeading'),
          content: <p>{t('policies.terms.materialsText')}</p>,
        },
        {
          heading: t('policies.terms.paymentsHeading'),
          content: (
            <p>
              {t('policies.terms.paymentsPart1')}
              <Link className={linkClass} to="/app/orders">
                {t('nav.orderHistory')}
              </Link>
              {t('policies.terms.paymentsPart2')}
              <Link className={linkClass} to={POLICY_LINKS.refund.path}>
                {t('policies.links.refund')}
              </Link>
              {t('policies.terms.paymentsPart3')}
            </p>
          ),
        },
      ],
    },
    privacy: {
      summary: t('policies.privacy.summary'),
      sections: [
        {
          heading: t('policies.privacy.infoHeading'),
          content: <p>{t('policies.privacy.infoText')}</p>,
        },
        {
          heading: t('policies.privacy.sharedHeading'),
          content: <p>{t('policies.privacy.sharedText')}</p>,
        },
        {
          heading: t('policies.privacy.questionsHeading'),
          content: (
            <>
              <p>{t('policies.privacy.questionsText')}</p>
              <SupportLink subject="Privacy request" />
            </>
          ),
        },
      ],
    },
    cookies: {
      summary: t('policies.cookies.summary'),
      sections: [
        {
          heading: t('policies.cookies.signInHeading'),
          content: <p>{t('policies.cookies.signInText')}</p>,
        },
        {
          heading: t('policies.cookies.storageHeading'),
          content: <p>{t('policies.cookies.storageText')}</p>,
        },
        {
          heading: t('policies.cookies.thirdPartyHeading'),
          content: (
            <p>
              {t('policies.cookies.thirdPartyBeforeLink')}
              <Link className={linkClass} to={POLICY_LINKS.privacy.path}>
                {t('policies.links.privacy')}
              </Link>
              {t('policies.cookies.thirdPartyAfterLink')}
            </p>
          ),
        },
      ],
    },
    instructor: getInstructorPolicyContent(t),
  };
}

export function PolicyPage({ policy }: { policy: PolicyId }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { t } = useTranslation();
  const title = t(`policies.links.${policy}`);
  const { summary, sections } = buildPolicies(t)[policy];

  useEffect(() => {
    heading.current?.focus();
  }, [policy]);

  return (
    <div className="mx-auto grid max-w-[1200px] gap-lg px-md py-xl lg:grid-cols-[13rem_minmax(0,1fr)] md:px-xxl md:py-section">
      <title>{`${title} | Pathly`}</title>
      <nav aria-label={t('policies.sidebarAria')} className="self-start rounded-xxl border border-hairline bg-surface p-md">
        <ul className="grid grid-cols-2 gap-xs lg:grid-cols-1">
          {(Object.entries(POLICY_LINKS) as [PolicyId, { path: string; title: string }][]).map(([id, { path }]) => (
            <li key={path}>
              <NavLink to={path} className={({ isActive }) => cn(
                'block rounded-md px-sm py-xs text-sm font-medium hover:bg-primary-wash hover:text-primary',
                isActive ? 'bg-primary-wash text-primary' : 'text-ink-secondary',
              )}>
                {t(`policies.links.${id}`)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <article className="min-w-0 overflow-hidden rounded-xxl border border-hairline bg-surface shadow-card">
        <header className="space-y-xs border-b border-hairline bg-primary-wash p-lg md:p-xxl">
          <h1 ref={heading} tabIndex={-1} className="scroll-mt-24 text-3xl font-bold text-ink outline-none md:text-4xl">
            {title}
          </h1>
          <p className="max-w-prose text-base leading-relaxed text-ink-secondary">{summary}</p>
        </header>
        <div className="divide-y divide-hairline px-lg md:px-xxl">
          {sections.map(({ heading, content }) => (
            <section key={heading} className="space-y-sm py-lg md:py-xl">
              <h2 className="text-xl font-bold text-ink">{heading}</h2>
              <div className="max-w-prose space-y-sm text-[15px] leading-relaxed text-ink-secondary">{content}</div>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
