'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { usePostHog } from 'posthog-js/react';
import { createClient } from '@/lib/supabase/client';
import { Logo } from '@/app/components/Logo';

function EyeIcon({ visible }: { visible: boolean }) {
  if (visible) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ae-text-subtle)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ae-text-subtle)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
      <path d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84c-.21 1.13-.84 2.08-1.8 2.72v2.26h2.91c1.7-1.57 2.69-3.88 2.69-6.62z" fill="#4285F4"/>
      <path d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26c-.81.54-1.84.86-3.05.86-2.34 0-4.32-1.58-5.03-3.71H.96v2.33C2.44 15.98 5.48 18 9 18z" fill="#34A853"/>
      <path d="M3.97 10.71A5.41 5.41 0 0 1 3.68 9c0-.59.1-1.17.29-1.71V4.96H.96A8.99 8.99 0 0 0 0 9c0 1.45.35 2.83.96 4.04l3.01-2.33z" fill="#FBBC05"/>
      <path d="M9 3.58c1.32 0 2.51.45 3.44 1.35l2.58-2.58C13.46.89 11.43 0 9 0 5.48 0 2.44 2.02.96 4.96l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z" fill="#EA4335"/>
    </svg>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const posthog = usePostHog();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaTimedOut, setCaptchaTimedOut] = useState(false);
  const turnstileRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);

  useEffect(() => {
    // After 5s without a token, show a hint for ad-blocker users
    const timeout = setTimeout(() => setCaptchaTimedOut(true), 5000);

    const render = () => {
      if (!turnstileRef.current || !(window as any).turnstile || widgetId.current) return;
      widgetId.current = (window as any).turnstile.render(turnstileRef.current, {
        sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
        size: 'invisible',
        callback: (token: string) => { clearTimeout(timeout); setCaptchaToken(token); },
        'error-callback': () => setCaptchaToken(null),
        'expired-callback': () => setCaptchaToken(null),
      });
    };
    if ((window as any).turnstile) { render(); return; }
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js';
    script.async = true;
    script.onload = render;
    document.head.appendChild(script);

    return () => clearTimeout(timeout);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/links/new`,
        captchaToken: captchaToken ?? undefined,
      },
    });

    if (error) {
      setError(error.message);
      setIsSubmitting(false);
      if (widgetId.current) (window as any).turnstile?.reset(widgetId.current);
      setCaptchaToken(null);
      return;
    }

    // Supabase ne renvoie pas d'erreur pour un email déjà inscrit (anti-énumération) :
    // l'utilisateur renvoyé n'a alors aucune identité.
    if (data.user && data.user.identities?.length === 0) {
      setError('Un compte existe déjà avec cet email. Connectez-vous ou réinitialisez votre mot de passe.');
      setIsSubmitting(false);
      if (widgetId.current) (window as any).turnstile?.reset(widgetId.current);
      setCaptchaToken(null);
      return;
    }

    posthog?.capture('signup', { method: 'email' });

    // Session immédiate (confirmation email désactivée) : on enchaîne sur la création d'alerte.
    if (data.session) {
      router.push('/links/new');
      return;
    }
    // Sinon l'utilisateur n'a pas de session tant qu'il n'a pas cliqué le lien reçu par email.
    setIsSubmitting(false);
    setEmailSent(true);
  }

  async function handleGoogleSignup() {
    setIsGoogleLoading(true);
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/links/new`,
      },
    });
  }

  if (emailSent) {
    return (
      <main style={{
        minHeight: '100vh', background: 'var(--ae-bg)',
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        fontFamily: 'inherit', padding: '24px 16px',
      }}>
        <div style={{ marginBottom: 36 }}>
          <Link href="/" style={{ textDecoration: 'none' }}>
            <Logo />
          </Link>
        </div>
        <div style={{
          background: 'var(--ae-surface)', borderRadius: 14,
          border: '0.5px solid var(--ae-border)', padding: '36px 40px',
          width: '100%', maxWidth: 400, textAlign: 'center',
          boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
        }}>
          <div style={{
            width: 52, height: 52, borderRadius: '50%', background: 'var(--ae-blue-bg)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto 20px', fontSize: 24,
          }}>✉️</div>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--ae-text)', marginBottom: 10, letterSpacing: -0.5 }}>
            Vérifiez votre boîte mail
          </h1>
          <p style={{ fontSize: 14, color: 'var(--ae-text-muted)', lineHeight: 1.6, marginBottom: 6 }}>
            Nous avons envoyé un lien de confirmation à <strong style={{ color: 'var(--ae-text)' }}>{email}</strong>.
            Cliquez dessus pour activer votre compte et créer votre première alerte.
          </p>
          <p style={{ fontSize: 12, color: 'var(--ae-text-subtle)', lineHeight: 1.6, marginTop: 16 }}>
            Rien reçu ? Regardez dans vos courriers indésirables, ou{' '}
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                color: 'var(--ae-primary)', fontSize: 12, textDecoration: 'underline',
              }}
            >
              réessayez avec une autre adresse
            </button>.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main style={{
      minHeight: '100vh', background: 'var(--ae-bg)',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      fontFamily: 'inherit', padding: '24px 16px',
    }}>
      <div style={{ marginBottom: 36 }}>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <Logo />
        </Link>
      </div>

      <div style={{
        background: 'var(--ae-surface)', borderRadius: 14,
        border: '0.5px solid var(--ae-border)', padding: '36px 40px',
        width: '100%', maxWidth: 400,
        boxShadow: '0 4px 24px rgba(0,0,0,0.06)',
      }}>
        <div style={{
          display: 'inline-block', background: 'var(--ae-amber-bg)', color: 'var(--ae-amber-text)',
          fontSize: 12, fontWeight: 500, padding: '4px 12px', borderRadius: 20,
          border: '1px solid var(--ae-amber-border)', marginBottom: 16,
        }}>
          Essai gratuit 7 jours — sans CB
        </div>

        <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--ae-text)', marginBottom: 6, letterSpacing: -0.5 }}>
          Créer un compte
        </h1>
        <p style={{ fontSize: 14, color: 'var(--ae-text-muted)', marginBottom: 24 }}>
          Commencez à recevoir vos alertes emploi.
        </p>

        <button
          type="button"
          onClick={handleGoogleSignup}
          disabled={isGoogleLoading}
          style={{
            width: '100%', display: 'flex', alignItems: 'center',
            justifyContent: 'center', gap: 10,
            padding: '11px 0', marginBottom: 20,
            background: 'var(--ae-surface)', border: '1px solid var(--ae-border)',
            borderRadius: 9, fontSize: 14, fontWeight: 500,
            color: 'var(--ae-text-body)', cursor: isGoogleLoading ? 'not-allowed' : 'pointer',
            opacity: isGoogleLoading ? 0.6 : 1,
          }}
        >
          <GoogleIcon />
          {isGoogleLoading ? 'Redirection...' : 'Continuer avec Google'}
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
          <div style={{ flex: 1, height: 1, background: 'var(--ae-border)' }} />
          <span style={{ fontSize: 12, color: 'var(--ae-text-subtle)' }}>ou</span>
          <div style={{ flex: 1, height: 1, background: 'var(--ae-border)' }} />
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text-body)', display: 'block', marginBottom: 6 }}>
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="vous@exemple.com"
              required
              style={{
                width: '100%', padding: '11px 14px',
                border: '1px solid var(--ae-border)', borderRadius: 8,
                fontSize: 14, color: 'var(--ae-text)', background: 'var(--ae-surface-2)',
                outline: 'none', boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ marginBottom: 24 }}>
            <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--ae-text-body)', display: 'block', marginBottom: 6 }}>
              Mot de passe
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="8 caractères minimum"
                required
                minLength={8}
                style={{
                  width: '100%', padding: '11px 40px 11px 14px',
                  border: '1px solid var(--ae-border)', borderRadius: 8,
                  fontSize: 14, color: 'var(--ae-text)', background: 'var(--ae-surface-2)',
                  outline: 'none', boxSizing: 'border-box',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute', right: 12, top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  padding: 0, display: 'flex', alignItems: 'center',
                }}
              >
                <EyeIcon visible={showPassword} />
              </button>
            </div>
          </div>

          {error && (
            <div style={{
              background: 'var(--ae-red-bg)', border: '1px solid var(--ae-red-border)',
              borderRadius: 8, padding: '10px 14px',
              fontSize: 13, color: 'var(--ae-red)', marginBottom: 18,
            }}>
              {error}
            </div>
          )}

          <div ref={turnstileRef} style={{ display: 'none' }} />

          <button
            type="submit"
            disabled={isSubmitting || !captchaToken}
            style={{
              width: '100%', padding: '12px 0',
              background: (isSubmitting || !captchaToken) ? 'var(--ae-blue-border-strong)' : 'var(--ae-primary-bg)',
              color: 'white', fontSize: 15, fontWeight: 600,
              border: 'none', borderRadius: 9,
              cursor: (isSubmitting || !captchaToken) ? 'not-allowed' : 'pointer',
            }}
          >
            {isSubmitting ? 'Création...' : !captchaToken ? 'Vérification en cours…' : 'Créer mon compte'}
          </button>
          {captchaTimedOut && !captchaToken && (
            <p style={{ fontSize: 12, color: 'var(--ae-text-subtle)', marginTop: 10, textAlign: 'center', lineHeight: 1.5 }}>
              Le bouton reste inactif ? Désactivez votre bloqueur de publicités et rechargez la page.
            </p>
          )}
        </form>

        <p style={{ fontSize: 12, color: 'var(--ae-text-subtle)', marginTop: 20, textAlign: 'center', lineHeight: 1.6 }}>
          En créant un compte, vous acceptez nos{' '}
          <Link href="/cgv" style={{ color: 'var(--ae-text-muted)', textDecoration: 'none' }}>conditions générales de vente</Link>
          {', '}nos{' '}
          <Link href="/legal" style={{ color: 'var(--ae-text-muted)', textDecoration: 'none' }}>mentions légales</Link>
          {' '}et notre{' '}
          <Link href="/privacy" style={{ color: 'var(--ae-text-muted)', textDecoration: 'none' }}>politique de confidentialité</Link>.
        </p>
      </div>

      <p style={{ fontSize: 12, color: 'var(--ae-text-subtle)', marginTop: 24, textAlign: 'center' }}>
        Déjà un compte ?{' '}
        <Link href="/auth/login" style={{ color: 'var(--ae-primary)', textDecoration: 'none', fontWeight: 500 }}>
          Se connecter
        </Link>
      </p>
    </main>
  );
}

