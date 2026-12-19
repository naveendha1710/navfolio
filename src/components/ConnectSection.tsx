import { forwardRef, useState, useEffect, useImperativeHandle, useRef, Suspense } from 'react';
import CurvedInput, { type CurvedInputHandle } from './ui/curved-input';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          size?: 'normal' | 'compact' | 'flexible';
          callback?: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

const TURNSTILE_SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim() || '';
const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export interface ConnectSectionProps {
  apiEndpoint?: string;
  className?: string;
}

export interface ConnectSectionHandle {
  focusInput: () => void;
}

export const ConnectSection = forwardRef<ConnectSectionHandle, ConnectSectionProps>(({
  apiEndpoint = '/api/contact',
  className = '',
}, ref) => {
  const [email, setEmail] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const curvedInputRef = useRef<CurvedInputHandle | null>(null);
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      focusInput: () => {
        curvedInputRef.current?.focus();
      },
    }),
    []
  );

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;

    let mounted = true;
    const renderWidget = () => {
      if (!mounted || !turnstileContainerRef.current || !window.turnstile) return;
      if (turnstileWidgetIdRef.current !== null) return;
      turnstileWidgetIdRef.current = window.turnstile.render(turnstileContainerRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'light',
        callback: (token: string) => {
          if (mounted) setTurnstileToken(token);
        },
        'expired-callback': () => {
          if (mounted) setTurnstileToken('');
        },
        'error-callback': () => {
          if (mounted) setTurnstileToken('');
        },
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const scriptId = 'cf-turnstile-script';
      let script = document.getElementById(scriptId) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', renderWidget);
      return () => {
        mounted = false;
        script?.removeEventListener('load', renderWidget);
        if (turnstileWidgetIdRef.current !== null && window.turnstile) {
          window.turnstile.remove(turnstileWidgetIdRef.current);
          turnstileWidgetIdRef.current = null;
        }
      };
    }

    return () => {
      mounted = false;
      if (turnstileWidgetIdRef.current !== null && window.turnstile) {
        window.turnstile.remove(turnstileWidgetIdRef.current);
        turnstileWidgetIdRef.current = null;
      }
    };
  }, []);

  const resetTurnstile = () => {
    if (TURNSTILE_SITE_KEY && turnstileWidgetIdRef.current !== null && window.turnstile) {
      window.turnstile.reset(turnstileWidgetIdRef.current);
      setTurnstileToken('');
    }
  };

  const handleSubmit = async (userEmail: string) => {
    if (!userEmail || !userEmail.trim()) return;

    const trimmed = userEmail.trim();
    if (
      trimmed.length > 254 ||
      /[\s,;<>\\"'`]/.test(trimmed) ||
      !STRICT_EMAIL_REGEX.test(trimmed)
    ) {
      setStatus('error');
      setMessage('Please enter a valid email address.');
      return;
    }

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setStatus('error');
      setMessage('Please complete the verification check first.');
      return;
    }

    setStatus('loading');
    setMessage('');

    const payload: Record<string, string> = {
      email: trimmed,
      _gotcha: honeypot,
    };
    if (TURNSTILE_SITE_KEY && turnstileToken) {
      payload.turnstileToken = turnstileToken;
    }

    try {
      const response = await fetch(apiEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json().catch(() => null)) as {
        success?: boolean;
        message?: string;
        error?: string;
        status?: string;
      } | null;

      if (response.ok && (data?.success || data?.status === 'success')) {
        setStatus('success');
        setMessage(data?.message || 'Resume sent! Check your inbox.');
        setEmail('');
        resetTurnstile();
      } else if (response.status === 429) {
        setStatus('error');
        setMessage(data?.error || 'Too many requests. Please wait a minute before trying again.');
        resetTurnstile();
      } else if (response.status === 403) {
        setStatus('error');
        setMessage(data?.error || 'Verification failed. Please refresh and try again.');
        resetTurnstile();
      } else {
        setStatus('error');
        setMessage(
          data?.error || data?.message || 'Failed to send resume. Please try again.'
        );
        resetTurnstile();
      }
    } catch (err) {
      console.error('[ConnectSection Error]', err);
      setStatus('error');
      setMessage('Network error. Please try again later.');
      resetTurnstile();
    }
  };

  return (
    <div className={`relative w-full flex flex-col items-center justify-center ${className}`}>
      {/* Hidden honeypot field for basic bot filtering */}
      <input
        type="text"
        name="_gotcha"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: '-9999px',
          width: '1px',
          height: '1px',
          opacity: 0,
          pointerEvents: 'none',
        }}
      />

      <div className="w-full max-w-lg">
        <Suspense fallback={null}>
          <CurvedInput
            ref={curvedInputRef}
            theme="light"
            placeholder="Enter your email to get my resume..."
            buttonText={status === 'loading' ? 'Sending...' : 'Send Resume'}
            value={email}
            onChange={(val) => {
              setEmail(val);
              if (status !== 'idle' && status !== 'loading') {
                setStatus('idle');
                setMessage('');
              }
            }}
            onSubmit={(val) => handleSubmit(val)}
            backgroundColor="#ffffff"
            textColor="#1e293b"
            placeholderColor="#94a3b8"
            borderColor="#cbd5e1"
            buttonColor="#334155"
            buttonTextColor="#ffffff"
            iconColor="#334155"
            shadowSize="md"
            shadowColor="#64748b"
            bend={24}
            height={60}
            width="100%"
          />
        </Suspense>
      </div>

      {TURNSTILE_SITE_KEY && (
        <div ref={turnstileContainerRef} className="mt-3 flex justify-center" />
      )}

      {/* Feedback Messages */}
      {status === 'success' && (
        <div className="mt-4 text-center text-sm font-medium text-emerald-600 transition-opacity duration-300">
          {message || 'Resume sent! Check your inbox.'}
        </div>
      )}
      {status === 'error' && (
        <div className="mt-4 text-center text-sm font-medium text-red-500 transition-opacity duration-300">
          {message || 'Something went wrong. Please try again.'}
        </div>
      )}
    </div>
  );
});

ConnectSection.displayName = 'ConnectSection';

export default ConnectSection;
