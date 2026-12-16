import { PublicRegistrationWizard } from '@/src/components/public/PublicRegistrationWizard';

export const metadata = {
  title: 'ZemiFix CMMS — Self-Service Organization Registration',
  description: 'Register your organization, select an operating mode, and provision your tenant database instantly.',
};

export default function RegisterPage() {
  return <PublicRegistrationWizard />;
}
