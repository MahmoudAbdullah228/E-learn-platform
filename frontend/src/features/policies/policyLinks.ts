export const REFUND_POLICY_PATH = '/refund-policy';
export const INSTRUCTOR_POLICY_PATH = '/instructor-policy';

export const POLICY_LINKS = {
  refund: { path: REFUND_POLICY_PATH, title: 'Refund Policy' },
  terms: { path: '/terms-of-service', title: 'Terms of Service' },
  privacy: { path: '/privacy-policy', title: 'Privacy Policy' },
  cookies: { path: '/cookie-policy', title: 'Cookie Policy' },
  instructor: { path: INSTRUCTOR_POLICY_PATH, title: 'Instructor Policy' },
} as const;

export type PolicyId = keyof typeof POLICY_LINKS;
