import React from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  BarChart3,
  History,
  Inbox,
  User,
  Settings,
} from 'lucide-react';
import type { NavItemConfig } from '@/lib/constants';

interface NavIconProps {
  name: NavItemConfig['iconName'];
  className?: string;
}

export const NavIcon: React.FC<NavIconProps> = ({ name, className = 'w-4 h-4' }) => {
  switch (name) {
    case 'LayoutDashboard':
      return <LayoutDashboard className={className} />;
    case 'PlusCircle':
      return <PlusCircle className={className} />;
    case 'BarChart3':
      return <BarChart3 className={className} />;
    case 'History':
      return <History className={className} />;
    case 'Inbox':
      return <Inbox className={className} />;
    case 'User':
      return <User className={className} />;
    case 'Settings':
      return <Settings className={className} />;
    default:
      return null;
  }
};
