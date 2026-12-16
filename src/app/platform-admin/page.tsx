import { PlatformAdminCommandCenter } from '@/src/components/platform-admin/PlatformAdminCommandCenter';

export const metadata = {
  title: 'ZemiFix CMMS — Platform Super Administrator Control Plane',
  description: 'Control-plane governance, multi-tenant organization management, and platform analytics.',
};

export default function PlatformAdminPage() {
  return <PlatformAdminCommandCenter />;
}
