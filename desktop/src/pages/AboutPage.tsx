import { useState } from 'react';
import { ExternalLink, FileText, Lock, Monitor, Scale, ShieldCheck } from 'lucide-react';
import { APP_CONFIG } from '../app/config';
import { validateExternalDeveloperUrl } from '../audio/amplitudeSmoothing';
import { BrandMark } from '../components/BrandMark';
import { LegalDocumentModal } from '../components/LegalDocumentModal';
import { Badge, Button, PageHeader } from '../components/ui';
import type { LegalDocId } from '../data/legalDocuments';
import { isTauriRuntime } from '../services/nativeBridge';

const PORTFOLIO_URL = 'https://raunaksharmaq64.github.io/portfolieo/';
const GITHUB_URL = 'https://github.com/raunaksharmaq64';

async function openVerifiedLink(url: string): Promise<void> {
  if (!validateExternalDeveloperUrl(url)) return;
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('open_external_url', { url });
      return;
    } catch {
      // Fall back to standard browser open
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function AboutPage() {
  const [openDoc, setOpenDoc] = useState<LegalDocId | null>(null);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="About" />

      {/* Product Identity */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-vf-border bg-vf-surface p-6">
        <div className="flex items-center gap-3.5">
          <BrandMark size={42} />
          <div>
            <h2 className="font-display text-[19px] font-semibold tracking-[-0.02em] text-vf-text-primary">
              {APP_CONFIG.appName}
            </h2>
            <p className="mt-0.5 text-[12.5px] text-vf-text-secondary">
              Speak naturally. Write effortlessly.
            </p>
            <p className="mt-1 font-mono text-[11px] text-vf-text-muted tabular-nums">
              Version {APP_CONFIG.appVersion} · Windows x64
            </p>
          </div>
        </div>
        <Badge tone="success" dot>
          Offline-first
        </Badge>
      </section>

      {/* Product Description */}
      <section className="space-y-2.5">
        <p className="text-[13.5px] leading-[1.6] text-vf-text-secondary">
          VaaniFlow is an offline-first Windows voice typing application that converts natural
          speech into text across compatible desktop applications. It is designed to provide
          convenient English and Roman Hinglish dictation with local speech processing and a
          privacy-focused experience.
        </p>
        <ul className="grid gap-1.5 pt-1 text-[13px] text-vf-text-secondary sm:grid-cols-2">
          <li className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-vf-accent" aria-hidden="true" />
            English &amp; Roman Hinglish dictation
          </li>
          <li className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-vf-accent" aria-hidden="true" />
            System-wide text insertion
          </li>
          <li className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-vf-accent" aria-hidden="true" />
            Local speech processing (CPU INT8)
          </li>
          <li className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-vf-accent" aria-hidden="true" />
            Privacy-focused, no account required
          </li>
        </ul>
      </section>

      <div className="border-t border-vf-border" />

      {/* Developer Profile */}
      <section className="space-y-3" aria-label="Developer profile">
        <h3 className="text-[13px] font-semibold text-vf-text-primary">Developer</h3>
        <div className="rounded-[12px] border border-vf-border bg-vf-surface p-5">
          <div className="flex items-start gap-4">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] border border-vf-border-strong bg-vf-surface-elevated font-display text-[16px] font-semibold tracking-[-0.02em] text-vf-accent-text"
              aria-hidden="true"
            >
              RS
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold text-vf-text-primary">Raunak Sharma</div>
              <div className="text-[12.5px] font-medium text-vf-text-secondary">
                Creator &amp; Developer of VaaniFlow
              </div>
              <div className="text-[12px] text-vf-text-muted">
                Full-Stack &amp; AI Software Engineer
              </div>
            </div>
          </div>

          <p className="mt-3.5 text-[13px] leading-[1.6] text-vf-text-secondary">
            Raunak Sharma is a developer passionate about building intelligent software,
            full-stack applications, AI-powered automation and privacy-focused digital products.
            VaaniFlow reflects his interest in creating practical software that simplifies
            everyday workflows through accessible technology.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<ExternalLink className="h-3.5 w-3.5" />}
              onClick={() => void openVerifiedLink(PORTFOLIO_URL)}
            >
              View Portfolio
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={<ExternalLink className="h-3.5 w-3.5" />}
              onClick={() => void openVerifiedLink(GITHUB_URL)}
            >
              GitHub
            </Button>
          </div>
          <p className="mt-3 text-[11.5px] text-vf-text-muted">
            Designed &amp; developed by Raunak Sharma.
          </p>
        </div>
      </section>

      <div className="border-t border-vf-border" />

      {/* Legal & Transparency (Offline Bundled) */}
      <section className="space-y-3" aria-label="Legal and security documents">
        <h3 className="text-[13px] font-semibold text-vf-text-primary">
          Legal, Privacy &amp; Licenses
        </h3>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setOpenDoc('privacy')}
            className="flex items-center gap-2.5 rounded-[8px] border border-vf-border bg-vf-surface px-3.5 py-2.5 text-left text-[13px] text-vf-text-primary transition-colors duration-150 hover:bg-vf-surface-hover"
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-vf-success" aria-hidden="true" />
            <span>Privacy Policy</span>
          </button>
          <button
            type="button"
            onClick={() => setOpenDoc('terms')}
            className="flex items-center gap-2.5 rounded-[8px] border border-vf-border bg-vf-surface px-3.5 py-2.5 text-left text-[13px] text-vf-text-primary transition-colors duration-150 hover:bg-vf-surface-hover"
          >
            <Scale className="h-4 w-4 shrink-0 text-vf-text-secondary" aria-hidden="true" />
            <span>Terms &amp; Conditions</span>
          </button>
          <button
            type="button"
            onClick={() => setOpenDoc('data-security')}
            className="flex items-center gap-2.5 rounded-[8px] border border-vf-border bg-vf-surface px-3.5 py-2.5 text-left text-[13px] text-vf-text-primary transition-colors duration-150 hover:bg-vf-surface-hover"
          >
            <Lock className="h-4 w-4 shrink-0 text-vf-text-secondary" aria-hidden="true" />
            <span>Data &amp; Security</span>
          </button>
          <button
            type="button"
            onClick={() => setOpenDoc('licenses')}
            className="flex items-center gap-2.5 rounded-[8px] border border-vf-border bg-vf-surface px-3.5 py-2.5 text-left text-[13px] text-vf-text-primary transition-colors duration-150 hover:bg-vf-surface-hover"
          >
            <FileText className="h-4 w-4 shrink-0 text-vf-text-secondary" aria-hidden="true" />
            <span>Open-Source Licenses</span>
          </button>
        </div>
      </section>

      <div className="border-t border-vf-border" />

      <section className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-vf-text-muted">
        <span className="inline-flex items-center gap-1.5">
          <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
          Supported: Windows 10 / 11 (x64)
        </span>
        <span>All documents readable offline</span>
      </section>

      {openDoc && <LegalDocumentModal docId={openDoc} onClose={() => setOpenDoc(null)} />}
    </div>
  );
}
