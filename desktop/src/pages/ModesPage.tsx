import { useState } from 'react';
import { Code2, FileText, Mail, Mic, Play, Wand2 } from 'lucide-react';
import { Badge, Button, InlineAlert, PageHeader } from '../components/ui';
import type { VaaniFlowApiClient } from '../services/apiClient';
import type {
  PreferredLanguage,
  RefinementModeId,
  RefinementPreviewResponse,
} from '../types/api';

interface ModesPageProps {
  apiClient: VaaniFlowApiClient;
  connected: boolean;
  language: PreferredLanguage;
  activeMode: RefinementModeId;
  onSelectMode: (mode: RefinementModeId) => void;
}

const MODES: Array<{
  id: RefinementModeId;
  name: string;
  desc: string;
  icon: typeof Mic;
}> = [
  {
    id: 'raw',
    name: 'Raw Dictation',
    desc: 'Minimal formatting; preserves spoken words verbatim.',
    icon: Mic,
  },
  {
    id: 'clean',
    name: 'Clean Dictation',
    desc: 'Removes obvious fillers, fixes punctuation spacing, and capitalizes sentences.',
    icon: FileText,
  },
  {
    id: 'smart',
    name: 'Smart Dictation',
    desc: 'Removes fillers and accidental duplicate words without changing meaning.',
    icon: Wand2,
  },
  {
    id: 'professional',
    name: 'Professional',
    desc: 'Clean sentence casing, crisp trailing punctuation, and zero casual fillers.',
    icon: Mail,
  },
  {
    id: 'developer',
    name: 'Developer',
    desc: 'Preserves identifiers, CLI syntax, and exact technical casing.',
    icon: Code2,
  },
];

export function ModesPage({
  apiClient,
  connected,
  language,
  activeMode,
  onSelectMode,
}: ModesPageProps) {
  const [sampleText, setSampleText] = useState(
    'um we are building a fast api backend with post gres and getUserById()',
  );
  const [preview, setPreview] = useState<RefinementPreviewResponse | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRunPreview = async () => {
    setRunning(true);
    setError(null);
    try {
      const result = await apiClient.previewRefinement({
        text: sampleText,
        mode: activeMode,
        language,
      });
      setPreview(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Preview failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Writing Modes"
        actions={<Badge tone="accent">Local deterministic pipeline</Badge>}
      />

      {!connected && (
        <InlineAlert tone="warning">
          Backend disconnected. Mode preview requires the local backend.
        </InlineAlert>
      )}
      {error && <InlineAlert tone="error">{error}</InlineAlert>}

      <ul className="divide-y divide-vf-border border-y border-vf-border">
        {MODES.map(({ id, name, desc, icon: Icon }) => {
          const selected = activeMode === id;
          return (
            <li
              key={id}
              className="flex flex-wrap items-center justify-between gap-3 py-3.5"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] border ${
                    selected
                      ? 'border-vf-accent bg-vf-accent/10 text-vf-accent-text'
                      : 'border-vf-border bg-vf-surface text-vf-text-secondary'
                  }`}
                  aria-hidden="true"
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-[13.5px] font-medium text-vf-text-primary">{name}</h2>
                  <p className="mt-0.5 text-[12px] text-vf-text-secondary">{desc}</p>
                </div>
              </div>
              <Button
                variant={selected ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => onSelectMode(id)}
              >
                {selected ? 'Active' : 'Use mode'}
              </Button>
            </li>
          );
        })}
      </ul>

      {/* Transcript Comparison Preview */}
      <section aria-label="Transcript refinement preview" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-medium uppercase tracking-[0.08em] text-vf-text-muted">
            Refinement Comparison Preview
          </h2>
          <Button
            variant="secondary"
            size="sm"
            loading={running}
            disabled={!connected}
            icon={<Play className="h-3.5 w-3.5" />}
            onClick={() => void handleRunPreview()}
          >
            Run Preview
          </Button>
        </div>

        <textarea
          aria-label="Sample input text"
          value={sampleText}
          onChange={(e) => setSampleText(e.target.value)}
          rows={2}
          className="w-full rounded-[8px] border border-vf-border bg-vf-surface px-3 py-2 text-[12.5px] text-vf-text-primary"
        />

        {preview && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[8px] border border-vf-border bg-vf-surface p-3">
              <div className="mb-1 font-mono text-[10.5px] uppercase text-vf-text-muted">
                Raw / Input
              </div>
              <p className="text-[12.5px] text-vf-text-secondary">{preview.raw_text}</p>
            </div>
            <div className="rounded-[8px] border border-vf-border-strong bg-vf-surface p-3">
              <div className="mb-1 flex items-center justify-between font-mono text-[10.5px] uppercase text-vf-accent-text">
                <span>Refined ({preview.mode})</span>
                <span>{preview.applied_rules.length} rules</span>
              </div>
              <p className="text-[12.5px] text-vf-text-primary">{preview.final_text}</p>
              {preview.applied_rules.length > 0 && (
                <p className="mt-2 font-mono text-[10.5px] text-vf-text-muted">
                  Applied: {preview.applied_rules.join(', ')}
                </p>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
