/**
 * QTracker Constants & Route Definitions
 */

export const APP_NAME = 'QTracker';
export const APP_TAGLINE = 'Personal Academic Work & Performance Analytics';

export const ROUTES = {
  HOME: '/',
  DASHBOARD: '/dashboard',
  LOG_SESSION: '/log',
  ANALYTICS: '/analytics',
  HISTORY: '/history',
  INBOX: '/inbox',
  PROFILE: '/profile',
  SETTINGS: '/settings',

  // Auth Routes
  AUTH_LOGIN: '/login',
  AUTH_SIGNUP: '/signup',
  AUTH_FORGOT_PASSWORD: '/forgot-password',
  AUTH_VERIFY: '/verify',
  AUTH_UPDATE_PASSWORD: '/update-password',
} as const;

export interface NavItemConfig {
  path: string;
  label: string;
  iconName:
    | 'LayoutDashboard'
    | 'PlusCircle'
    | 'BarChart3'
    | 'History'
    | 'Inbox'
    | 'User'
    | 'Settings';
  badgeKey?: 'unreadNotifications';
}

export const PRIMARY_NAV_ITEMS: NavItemConfig[] = [
  { path: ROUTES.DASHBOARD, label: 'Dashboard', iconName: 'LayoutDashboard' },
  { path: ROUTES.LOG_SESSION, label: 'Log Session', iconName: 'PlusCircle' },
  { path: ROUTES.ANALYTICS, label: 'Analytics', iconName: 'BarChart3' },
  { path: ROUTES.HISTORY, label: 'History', iconName: 'History' },
  {
    path: ROUTES.INBOX,
    label: 'Inbox',
    iconName: 'Inbox',
    badgeKey: 'unreadNotifications',
  },
  { path: ROUTES.PROFILE, label: 'Profile', iconName: 'User' },
];

export const SECONDARY_NAV_ITEMS: NavItemConfig[] = [
  { path: ROUTES.SETTINGS, label: 'Settings', iconName: 'Settings' },
];

export const TIME_WINDOWS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This Week' },
  { value: 'month', label: 'This Month' },
  { value: 'all_time', label: 'All Time' },
] as const;
