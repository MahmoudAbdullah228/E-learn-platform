import { useEffect, useRef, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { POLICY_LINKS, type PolicyId } from './policyLinks';

const linkClass = 'font-semibold text-primary underline underline-offset-4 hover:text-primary-light';
const supportEmail = import.meta.env.VITE_SUPPORT_EMAIL?.trim();

function SupportLink({ subject }: { subject: string }) {
  if (!supportEmail || !/^[^\s@?#]+@[^\s@?#]+\.[^\s@?#]+$/.test(supportEmail)) {
    return <p>A support email is currently unavailable here.</p>;
  }

  return (
    <a className={linkClass} href={`mailto:${encodeURIComponent(supportEmail).replace('%40', '@')}?subject=${encodeURIComponent(subject)}`}>
      Email Pathly Support
    </a>
  );
}

interface PolicyContent {
  summary: string;
  sections: { heading: string; content: ReactNode }[];
}

const policies: Record<PolicyId, PolicyContent> = {
  refund: {
    summary: 'Request a full refund for a paid course within 14 days of payment confirmation.',
    sections: [
      {
        heading: 'Refund eligibility',
        content: <p>The 14-day window starts when your payment is confirmed. A full refund returns the amount you actually paid for the course, including any discount reflected in your order total. The money is returned to the original payment method. Your payment provider determines when it appears on your statement.</p>,
      },
      {
        heading: 'How to request a refund',
        content: <>
          <p>Sign in, open <Link className={linkClass} to="/app/orders">Order History</Link>, and copy the order ID. Include it when contacting Pathly Support from the email address used for your purchase. The Pathly team handles refund requests. You can check the refund status in the order details once the request is being processed.</p>
          <SupportLink subject="Course refund request" />
        </>,
      },
      {
        heading: 'Course access and progress',
        content: <p>Once the full refund is confirmed, your paid course access ends. Pathly keeps your lesson progress on your account. If you later purchase the same course with the same account, you can resume with your saved progress for lessons that are still in the course.</p>,
      },
    ],
  },
  terms: {
    summary: 'These terms explain how you can use Pathly, buy courses, and share teaching materials.',
    sections: [
      {
        heading: 'Your account',
        content: <p>Use an email address you control and keep your login credentials and one-time codes private. Course access is for the account that enrolled. Use Pathly in a way that respects other learners, instructors, and their rights.</p>,
      },
      {
        heading: 'Course access and materials',
        content: <p>You may use course materials you have access to for your own learning. Sharing login credentials, reselling or redistributing materials without permission, and bypassing access controls are prohibited. Instructors should upload materials they own or have permission to share.</p>,
      },
      {
        heading: 'Payments and refunds',
        content: <p>Review the course and order total before confirming payment. Check your receipt and payment status in <Link className={linkClass} to="/app/orders">Order History</Link>. The <Link className={linkClass} to={POLICY_LINKS.refund.path}>Refund Policy</Link> explains the refund window and what happens to access and progress afterward.</p>,
      },
    ],
  },
  privacy: {
    summary: 'Learn what information Pathly uses to run your account, deliver courses, and process orders.',
    sections: [
      {
        heading: 'Information Pathly uses',
        content: <p>Pathly uses account details such as your name, email address, and profile image, as well as information about enrollments, lesson progress, saved courses, orders, and refunds. Instructor profiles and published course information can appear in the public catalog.</p>,
      },
      {
        heading: 'How it is used and shared',
        content: <p>Pathly uses this information to manage sign-in, remember learning progress, process orders, and support the platform. The selected payment provider, Stripe or Paymob, hosts checkout and handles card details. Paymob also receives the mobile number entered for local checkout. Mux delivers course video, Cloudinary serves images and attachments, and the configured email service delivers account messages. Course analytics show instructors aggregated progress across their courses.</p>,
      },
      {
        heading: 'Your information and privacy questions',
        content: <>
          <p>You can update available profile details from your account settings. For questions about your information or to submit a privacy request, contact Pathly Support.</p>
          <SupportLink subject="Privacy request" />
        </>,
      },
    ],
  },
  cookies: {
    summary: 'Pathly uses a sign-in cookie and temporary browser storage to keep account and checkout flows working.',
    sections: [
      {
        heading: 'Sign-in cookie',
        content: <p>Pathly uses an HttpOnly session cookie to keep you signed in and securely renew your session. Signing out clears the cookie from your browser.</p>,
      },
      {
        heading: 'Temporary browser storage',
        content: <p>Pathly uses session storage to find the pending order when you return from checkout and to remember a course you wanted to save while signing in.</p>,
      },
      {
        heading: 'Third-party services and browser controls',
        content: <p>Hosted checkout and media services may use their own browser storage. You can clear or block cookies and site storage in your browser. Blocking the sign-in cookie can prevent some account features from working. See the <Link className={linkClass} to={POLICY_LINKS.privacy.path}>Privacy Policy</Link> for more information about the services Pathly uses.</p>,
      },
    ],
  },
};

export function PolicyPage({ policy }: { policy: PolicyId }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { title } = POLICY_LINKS[policy];
  const { summary, sections } = policies[policy];

  useEffect(() => {
    heading.current?.focus();
  }, [policy]);

  return (
    <div className="mx-auto grid max-w-[1200px] gap-lg px-md py-xl lg:grid-cols-[13rem_minmax(0,1fr)] md:px-xxl md:py-section">
      <title>{title} | Pathly</title>
      <nav aria-label="Pathly policies" className="self-start rounded-xxl border border-hairline bg-surface p-md">
        <ul className="grid grid-cols-2 gap-xs lg:grid-cols-1">
          {Object.values(POLICY_LINKS).map(({ path, title }) => (
            <li key={path}>
              <NavLink to={path} className={({ isActive }) => cn(
                'block rounded-md px-sm py-xs text-sm font-medium hover:bg-primary-wash hover:text-primary',
                isActive ? 'bg-primary-wash text-primary' : 'text-ink-secondary',
              )}>
                {title}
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
