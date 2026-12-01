import {
  BellOutlined,
  BookOutlined,
  HeartOutlined,
  DashboardOutlined,
  HistoryOutlined,
  LogoutOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { Avatar, Button, Layout, Menu } from 'antd';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/app/hooks';
import { PathlyLogo } from '@/components/common/PathlyLogo';
import { useDashboardNotify } from '@/components/dashboard';
import { useLogoutAction } from '@/features/auth/useLogoutAction';
import { DashboardThemeProvider } from '@/layouts/DashboardThemeProvider';

const { Header, Sider, Content } = Layout;

function AppLayoutInner() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.auth.user);
  const { message } = useDashboardNotify();
  const { handleLogout, isLoggingOut } = useLogoutAction((msg, isErr) => {
    if (isErr) void message.error(msg);
  });

  const menuItems = [
    { key: '/app/dashboard', icon: <DashboardOutlined />, label: 'Dashboard' },
    { key: '/app/my-courses', icon: <BookOutlined />, label: 'My Courses' },
    ...(user?.roles.includes('student') ? [{ key: '/app/saved-courses', icon: <HeartOutlined />, label: 'Saved Courses' }] : []),
    { key: '/app/orders', icon: <HistoryOutlined />, label: 'Order History' },
    { key: '/app/profile', icon: <UserOutlined />, label: 'Profile' },
  ];

  const activeKey =
    menuItems.find((item) => location.pathname.startsWith(item.key))?.key ?? '/app/dashboard';

  return (
    <Layout className="min-h-screen bg-canvas">
      <Header className="flex items-center justify-between bg-surface border-b border-hairline" style={{ paddingInline: 'clamp(8px, 2.5vw, 24px)' }}>
        <PathlyLogo to="/" />
        <div className="flex items-center gap-0 sm:gap-md">
          <Link to="/courses" aria-label="Explore Courses" className="grid size-11 shrink-0 place-items-center text-sm font-medium text-ink-nav hover:text-primary sm:h-auto sm:w-auto">
            <BookOutlined aria-hidden="true" className="sm:hidden" />
            <span className="hidden sm:inline">Explore Courses</span>
          </Link>
          {user?.roles.includes('student') && (
            <Link to="/app/saved-courses" aria-label="Saved Courses" title="Saved Courses"
              className="grid size-11 shrink-0 place-items-center rounded-lg text-ink-nav hover:bg-primary-tint focus-visible:outline-2 focus-visible:outline-teal-700 md:hidden">
              <HeartOutlined />
            </Link>
          )}
          <Button type="text" icon={<BellOutlined />} aria-label="Notifications" className="size-8! sm:size-10!" />
          <Link to="/app/profile" className="flex items-center gap-xs">
            <Avatar
              src={user?.avatarUrl ?? undefined}
              icon={!user?.avatarUrl ? <UserOutlined /> : undefined}
              className="size-8! bg-primary-tint text-primary sm:size-10!"
            />
          </Link>
          <Button
            type="text"
            className="size-8! sm:size-10!"
            icon={<LogoutOutlined />}
            loading={isLoggingOut}
            onClick={handleLogout}
            aria-label="Log out"
          />
        </div>
      </Header>

      <Layout className="bg-canvas">
        <Sider
          width={240}
          breakpoint="md"
          collapsedWidth={0}
          className="bg-canvas pt-xl px-xs"
        >
          <div className="px-md pb-xs text-[12px] font-bold uppercase tracking-[0.06em] text-ink-muted">
            Student Account
          </div>
          <Menu
            mode="inline"
            selectedKeys={[activeKey]}
            items={menuItems}
            onClick={({ key }) => navigate(key)}
            className="bg-transparent border-r-0"
          />
        </Sider>

        <Content className="p-xl">
          <div className="mx-auto max-w-[1200px]">
            <Outlet />
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}

export default function AppLayout() {
  return (
    <DashboardThemeProvider>
      <AppLayoutInner />
    </DashboardThemeProvider>
  );
}
