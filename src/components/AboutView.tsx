import {ArrowLeft} from 'lucide-react';
import {PhantomLogo} from './PhantomLogo';

interface AboutViewProps {
  onBack: () => void;
}

export function AboutView({onBack}: AboutViewProps) {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-2 text-sm text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back</span>
      </button>

      <header className="mt-4 flex items-center gap-4 border-b border-[var(--border-hairline)] pb-6">
        <PhantomLogo size={48} className="shrink-0 text-[var(--text-primary)]" />
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-wider text-[var(--text-primary)] sm:text-3xl">
            PHANTOM
          </h1>
          <p className="mt-1 text-xs text-[var(--text-muted)] font-mono-data">
            Version 1.0.0 · Offline Physics &amp; Mathematics Reference
          </p>
        </div>
      </header>

      <div className="mt-6 space-y-6">
        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Overview
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            PHANTOM is a lightweight, offline-first academic formula sheet covering core equations in
            Physics, General Mathematics, and Higher Mathematics. Bookmark key formulas, search by
            mathematical symbol, and review definitions and SI units anywhere without requiring an
            active internet connection.
          </p>
        </section>

        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Technical Stack
          </h2>
          <dl className="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
            <div className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row">
              <dt className="text-[var(--text-secondary)]">Web &amp; Offline PWA</dt>
              <dd className="font-mono-data text-xs text-[var(--text-primary)]">
                Vite static output · TypeScript · Tailwind CSS · Workbox
              </dd>
            </div>
            <div className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row">
              <dt className="text-[var(--text-secondary)]">Math Typesetting</dt>
              <dd className="font-mono-data text-xs text-[var(--text-primary)]">
                KaTeX (locally bundled fonts for offline reading)
              </dd>
            </div>
            <div className="flex flex-col justify-between gap-1 py-2.5 sm:flex-row">
              <dt className="text-[var(--text-secondary)]">Data Storage</dt>
              <dd className="font-mono-data text-xs text-[var(--text-primary)]">
                On-device localStorage only · No backend server
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Reference Disclaimer
          </h2>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
            All formulas are standard classical and mathematical identities curated strictly as a
            personal study aid. They are not represented as an officially approved examination board
            syllabus. No analytics, tracking, or user accounts are collected.
          </p>
        </section>
      </div>
    </div>
  );
}
