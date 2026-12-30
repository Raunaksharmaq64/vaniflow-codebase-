import { RefreshCw } from 'lucide-react';
import { APP_CONFIG } from '../app/config';
import { Badge, Button, InlineAlert, PageHeader } from '../components/ui';
import type { ResolvedGraphicsQuality } from '../graphics/quality/graphicsQuality';
import { isTauriRuntime } from '../services/nativeBridge';
import type { ProvidersStatusResponse, SystemStatusResponse } from '../types/api';

interface SystemHealthPageProps {
  connected: boolean;
  loading: boolean;
  error: string | null;
  systemStatus: SystemStatusResponse | null;
  providersStatus: ProvidersStatusResponse | null;
  graphicsResolved: ResolvedGraphicsQuality;
  hasWebGL: boolean;
  onRefresh: () => void;
}

export function SystemHealthPage({
  connected,
  loading,
  error,
  systemStatus,
  providersStatus,
  graphicsResolved,
  hasWebGL,
  onRefresh,
}: SystemHealthPageProps) {
  const runtimeRows = [
    {
      label: 'Backend',
      value: (
        <Badge tone={connected ? 'success' : 'error'} dot>
          {connected ? 'Connected' : 'Disconnected'}
        </Badge>
      ),
    },
    { label: 'App Version', value: APP_CONFIG.appVersion, mono: true },
    { label: 'Backend Version', value: systemStatus?.backend_version ?? 'Unavailable', mono: true },
    {
      label: 'Operating System',
      value: systemStatus
        ? `${systemStatus.operating_system} ${systemStatus.os_release}`
        : 'Unavailable',
    },
    {
      label: 'Database',
      value: systemStatus?.database.connected
        ? `SQLite Ready (schema: ${systemStatus.database.schema_version ?? 'none'})`
        : 'Unavailable',
    },
    { label: 'Python Runtime', value: systemStatus?.python_version ?? 'Unavailable', mono: true },
    {
      label: 'Renderer',
      value: `${hasWebGL ? 'WebGL available' : 'No WebGL'} · quality: ${graphicsResolved}`,
      mono: true,
    },
    {
      label: 'Desktop Runtime',
      value: isTauriRuntime() ? 'Tauri v2 Native' : 'WebOnly (Browser)',
      mono: true,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Health"
        actions={
          <Button
            variant="secondary"
            size="sm"
            loading={loading}
            icon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={onRefresh}
          >
            Refresh
          </Button>
        }
      />

      {error && <InlineAlert tone="warning">{error}</InlineAlert>}

      <section aria-label="Runtime diagnostics">
        <h2 className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-vf-text-muted">
          Runtime
        </h2>
        <dl className="divide-y divide-vf-border border-y border-vf-border text-[13px]">
          {runtimeRows.map((row) => (
            <div key={row.label} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <dt className="text-vf-text-secondary">{row.label}</dt>
              <dd
                className={`text-vf-text-primary ${
                  row.mono ? 'font-mono text-[12.5px] tabular-nums' : 'font-medium'
                }`}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-label="Provider registry">
        <h2 className="mb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-vf-text-muted">
          Providers
        </h2>
        {!providersStatus ? (
          <div className="border-y border-vf-border py-5 text-[12.5px] text-vf-text-secondary">
            Connect to the local backend to inspect provider stub status.
          </div>
        ) : (
          <ul className="divide-y divide-vf-border border-y border-vf-border text-[13px]">
            {providersStatus.providers.map((provider) => (
              <li
                key={provider.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <div className="font-medium text-vf-text-primary">{provider.display_name}</div>
                  <div className="mt-0.5 text-[12px] text-vf-text-secondary">{provider.reason}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge tone={provider.is_local ? 'accent' : 'neutral'}>
                    {provider.is_local ? 'Local' : 'Cloud'}
                  </Badge>
                  <Badge tone="warning">{provider.status}</Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
