import type { ReactNode } from 'react';
import { App as AntdApp, ConfigProvider } from 'antd';
import arEG from 'antd/locale/ar_EG';
import enUS from 'antd/locale/en_US';
import { getAntdTheme } from '@/app/antdTheme';
import { useTranslation } from '@/i18n';

interface DashboardThemeProviderProps {
  children: ReactNode;
}

export function DashboardThemeProvider({ children }: DashboardThemeProviderProps) {
  const { lang, dir } = useTranslation();

  return (
    <ConfigProvider
      direction={dir}
      locale={lang === 'ar' ? arEG : enUS}
      theme={getAntdTheme(lang)}
    >
      <AntdApp>{children}</AntdApp>
    </ConfigProvider>
  );
}
