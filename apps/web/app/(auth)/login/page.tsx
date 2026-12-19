import { Suspense } from 'react';
import { LoginForm } from './login-form';

type LoginPageProps = {
  searchParams: Promise<{ session?: string }>;
};

async function LoginContent({ searchParams }: LoginPageProps) {
  const { session } = await searchParams;
  return <LoginForm sessionExpired={session === 'expired'} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense
      fallback={
        <div
          className="min-h-screen"
          aria-busy="true"
          aria-label="Loading login"
        />
      }
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
