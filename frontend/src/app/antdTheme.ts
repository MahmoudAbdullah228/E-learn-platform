import type { ThemeConfig } from 'antd';
import type { AppLanguage } from '@/i18n';

const LATIN_FONT =
  "'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
const ARABIC_FONT =
  "'Almarai', 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

/**
 * Ant Design theme mapped strictly to 04-design-system.md tokens.
 * Imported ONLY inside lazy-loaded authenticated/dashboard route chunks
 * to maintain bundle isolation from public/auth pages.
 */
export const pathlyAntdTheme: ThemeConfig = {
  token: {
    colorPrimary: '#088395',
    colorPrimaryHover: '#37b7c3',
    colorPrimaryActive: '#088395',
    colorPrimaryBg: '#e5f3f5',
    colorPrimaryBgHover: '#f3f9fa',
    colorPrimaryBorder: '#9dd6dc',
    colorInfo: '#088395',
    colorSuccess: '#22c55e',
    colorSuccessBg: '#dcfce7',
    colorSuccessBorder: '#bbf7d0',
    colorError: '#ef4444',
    colorErrorBg: '#fef2f2',
    colorText: '#071952',
    colorTextHeading: '#071952',
    colorTextSecondary: '#708294',
    colorTextTertiary: '#7d8794',
    colorTextQuaternary: '#929cad',
    colorTextPlaceholder: '#929cad',
    colorBgLayout: '#ebf4f6',
    colorBgContainer: '#ffffff',
    colorBgElevated: '#ffffff',
    colorBorder: '#e5e7eb',
    colorBorderSecondary: '#f1f3f5',
    fontFamily: LATIN_FONT,
    fontSize: 14,
    borderRadius: 8,
    borderRadiusSM: 6,
    borderRadiusLG: 12,
    borderRadiusXS: 4,
    boxShadow: '0 2px 4px rgba(7, 25, 82, 0.03)',
    boxShadowSecondary: '0 12px 32px rgba(7, 25, 82, 0.04)',
    controlHeight: 40,
    controlHeightLG: 46,
    controlHeightSM: 32,
  },
  components: {
    Button: {
      borderRadius: 6,
      borderRadiusLG: 8,
      borderRadiusSM: 6,
      fontWeight: 600,
      primaryShadow: '0 4px 8px rgba(8, 131, 149, 0.15)',
      defaultBorderColor: '#ebf4f6',
      defaultColor: '#071952',
      defaultHoverBorderColor: '#088395',
      defaultHoverColor: '#088395',
      paddingInline: 24,
      paddingInlineLG: 24,
      controlHeight: 40,
      controlHeightLG: 46,
    },
    Input: {
      borderRadius: 8,
      activeBorderColor: '#088395',
      hoverBorderColor: '#37b7c3',
      activeShadow: '0 0 0 2px rgba(8, 131, 149, 0.1)',
      paddingBlock: 10,
      paddingInline: 14,
    },
    Select: {
      borderRadius: 8,
      optionSelectedBg: '#f3f9fa',
      optionSelectedColor: '#088395',
      optionSelectedFontWeight: 600,
    },
    Card: {
      borderRadiusLG: 12,
      boxShadowTertiary: '0 2px 4px rgba(7, 25, 82, 0.03)',
      paddingLG: 16,
      colorBorderSecondary: '#f1f3f5',
    },
    Table: {
      borderRadiusLG: 12,
      headerBg: '#f8f9fa',
      headerColor: '#7d8794',
      headerSplitColor: 'transparent',
      borderColor: '#e5e7eb',
      rowHoverBg: '#f3f9fa',
      cellPaddingBlock: 12,
      cellPaddingInline: 16,
    },
    Menu: {
      itemBg: 'transparent',
      itemColor: '#4b5563',
      itemHoverBg: '#ffffff',
      itemHoverColor: '#088395',
      itemSelectedBg: '#ffffff',
      itemSelectedColor: '#088395',
      itemBorderRadius: 8,
      itemMarginInline: 8,
    },
    Layout: {
      bodyBg: '#ebf4f6',
      headerBg: '#ffffff',
      siderBg: '#ebf4f6',
      headerHeight: 64,
    },
    Segmented: {
      trackBg: '#ffffff',
      itemColor: '#071952',
      itemHoverColor: '#088395',
      itemSelectedBg: '#088395',
      itemSelectedColor: '#ffffff',
      borderRadius: 8,
      borderRadiusSM: 6,
    },
    Progress: {
      defaultColor: '#088395',
      remainingColor: '#f3f4f6',
    },
    Tag: {
      borderRadiusSM: 4,
    },
    Modal: {
      borderRadiusLG: 24,
      boxShadow: '0 12px 32px rgba(7, 25, 82, 0.04)',
      paddingContentHorizontalLG: 32,
    },
    Statistic: {
      titleFontSize: 12,
      contentFontSize: 24,
    },
  },
};

export function getAntdTheme(lang: AppLanguage): ThemeConfig {
  if (lang !== 'ar') return pathlyAntdTheme;
  return {
    ...pathlyAntdTheme,
    token: {
      ...pathlyAntdTheme.token,
      fontFamily: ARABIC_FONT,
    },
  };
}
