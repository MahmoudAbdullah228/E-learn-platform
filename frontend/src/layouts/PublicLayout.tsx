import { Menu, Search, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAppSelector } from '@/app/hooks';
import { LanguageToggle } from '@/components/common/LanguageToggle';
import { PathlyLogo } from '@/components/common/PathlyLogo';
import { PublicToastProvider } from '@/components/public';
import { POLICY_LINKS, type PolicyId } from '@/features/policies/policyLinks';
import { WishlistLoginContinuation } from '@/features/wishlist/WishlistLoginContinuation';
import { useTranslation } from '@/i18n';
import { cn } from '@/lib/cn';

const CURRENT_YEAR = new Date().getFullYear();

export function PublicLayout() {
  const user = useAppSelector((state) => state.auth.user);
  const { t } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const dashboardPath = user?.roles.includes('admin')
    ? '/admin/dashboard'
    : user?.roles.includes('instructor')
      ? '/instructor/dashboard'
      : '/app/dashboard';

  return (
    <PublicToastProvider>
      <WishlistLoginContinuation />
      <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Top Navbar — 04-design-system.md nav-bar */}
      <header className="sticky top-0 z-30 bg-surface border-b border-hairline">
        <div className="mx-auto max-w-[1200px] px-md md:px-xxl h-16 flex items-center justify-between gap-md">
          <PathlyLogo />

          <nav className="hidden md:flex items-center gap-xl text-[14px]">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                cn(
                  'font-medium transition-colors',
                  isActive ? 'text-primary font-semibold' : 'text-ink hover:text-primary',
                )
              }
            >
              {t('nav.home')}
            </NavLink>
            <NavLink
              to="/courses"
              className={({ isActive }) =>
                cn(
                  'font-medium transition-colors',
                  isActive ? 'text-primary font-semibold' : 'text-ink hover:text-primary',
                )
              }
            >
              {t('nav.exploreCourses')}
            </NavLink>
            <Link
              to="/courses"
              aria-label={t('nav.searchCoursesAria')}
              className="text-ink-muted hover:text-primary transition-colors p-xs rounded-md"
            >
              <Search className="h-4 w-4" />
            </Link>
          </nav>

          <div className="flex items-center gap-sm md:gap-md">
            <LanguageToggle />
            {(!user || !user.roles.includes('instructor')) && (
              <Link
                to="/instructor/apply"
                className="hidden sm:inline-block text-[14px] font-medium text-ink hover:text-primary transition-colors"
              >
                {t('nav.becomeInstructor')}
              </Link>
            )}
            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex items-center justify-center bg-primary hover:bg-primary-light text-on-primary text-[14px] font-semibold leading-none rounded-sm px-md md:px-xl py-sm shadow-button transition-colors"
              >
                {t('nav.dashboard')}
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="hidden sm:inline-block text-[14px] font-semibold text-ink hover:text-primary transition-colors"
                >
                  {t('nav.logIn')}
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center bg-primary hover:bg-primary-light text-on-primary text-[14px] font-semibold leading-none rounded-sm px-md md:px-xl py-sm shadow-button transition-colors"
                >
                  {t('nav.signUp')}
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-xs rounded-md text-ink hover:text-primary hover:bg-surface-muted transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label={t('nav.mobileNavAria')}
            className="md:hidden bg-surface border-t border-hairline px-md py-md flex flex-col gap-xs text-[14px]"
          >
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="py-xs font-medium text-ink hover:text-primary"
            >
              {t('nav.home')}
            </Link>
            <Link
              to="/courses"
              onClick={() => setMobileMenuOpen(false)}
              className="py-xs font-medium text-ink hover:text-primary"
            >
              {t('nav.exploreCourses')}
            </Link>
            {(!user || !user.roles.includes('instructor')) && (
              <Link
                to="/instructor/apply"
                onClick={() => setMobileMenuOpen(false)}
                className="py-xs font-medium text-ink hover:text-primary"
              >
                {t('nav.becomeInstructor')}
              </Link>
            )}
            {!user && (
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="py-xs font-semibold text-primary"
              >
                {t('nav.logIn')}
              </Link>
            )}
          </nav>
        )}
      </header>

      {/* Main content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer — 04-design-system.md footer */}
      <footer className="bg-surface border-t border-hairline">
        <div className="mx-auto max-w-[1200px] px-md pt-xl pb-md md:px-xxl md:pt-xxl">
          <div className="grid grid-cols-3 gap-x-sm gap-y-lg sm:gap-x-lg md:grid-cols-[1.4fr_repeat(3,minmax(0,1fr))]">
            <div className="col-span-3 space-y-xs md:col-span-1">
              <PathlyLogo />
              <p className="max-w-[17rem] text-[14px] text-ink-secondary leading-relaxed">
                {t('nav.footerTagline')}
              </p>
            </div>

            <div>
              <h3 className="text-[14px] font-semibold text-ink mb-sm">{t('nav.footerDiscovery')}</h3>
              <ul className="space-y-xs text-[14px] text-ink-secondary">
                <li>
                  <Link to="/courses" className="hover:text-primary transition-colors">
                    {t('nav.exploreCourses')}
                  </Link>
                </li>
                <li>
                  <Link to="/courses?pricing=free" className="hover:text-primary transition-colors">
                    {t('nav.footerFreeCourses')}
                  </Link>
                </li>
                <li>
                  <Link to="/courses?pricing=paid" className="hover:text-primary transition-colors">
                    {t('nav.footerPaidCourses')}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[14px] font-semibold text-ink mb-sm">{t('nav.footerInstructor')}</h3>
              <ul className="space-y-xs text-[14px] text-ink-secondary">
                <li>
                  <Link to="/instructor/apply" className="hover:text-primary transition-colors">
                    {t('nav.becomeInstructor')}
                  </Link>
                </li>
                <li>
                  <Link to="/instructor/dashboard" className="hover:text-primary transition-colors">
                    {t('nav.instructorStudio')}
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-[14px] font-semibold text-ink mb-sm">{t('nav.footerAccount')}</h3>
              <ul className="space-y-xs text-[14px] text-ink-secondary">
                <li>
                  <Link to="/login" className="hover:text-primary transition-colors">
                    {t('nav.logIn')}
                  </Link>
                </li>
                <li>
                  <Link to="/register" className="hover:text-primary transition-colors">
                    {t('nav.footerCreateAccount')}
                  </Link>
                </li>
                <li>
                  <Link to="/app/dashboard" className="hover:text-primary transition-colors">
                    {t('nav.footerStudentDashboard')}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-xl flex flex-col items-center gap-sm border-t border-hairline pt-sm text-[13px] md:flex-row-reverse md:justify-between">
            <nav aria-label={t('nav.footerPoliciesAria')}>
              <ul className="grid grid-cols-2 gap-x-lg text-center text-ink-secondary sm:flex sm:flex-wrap sm:justify-center md:justify-end">
                {(Object.entries(POLICY_LINKS) as [PolicyId, { path: string; title: string }][]).map(([id, { path }]) => (
                  <li key={path}>
                    <Link to={path} className="inline-flex min-h-7 items-center transition-colors hover:text-primary hover:underline">
                      {t(`policies.links.${id}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <p className="text-ink-muted">{t('nav.copyright', { year: CURRENT_YEAR })}</p>
          </div>
        </div>
      </footer>
      </div>
    </PublicToastProvider>
  );
}
