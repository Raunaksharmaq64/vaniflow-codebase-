import { useCallback, useEffect, useState } from 'react';
import { Clock, Copy, Download, Search, Trash2 } from 'lucide-react';
import { Button, EmptyState, InlineAlert, PageHeader } from '../components/ui';
import type { VaaniFlowApiClient } from '../services/apiClient';
import type { TranscriptRecord } from '../types/api';

interface HistoryPageProps {
  apiClient: VaaniFlowApiClient;
  connected: boolean;
}

export function HistoryPage({ apiClient, connected }: HistoryPageProps) {
  const [items, setItems] = useState<TranscriptRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [language, setLanguage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    if (!connected) {
      setItems([]);
      setTotal(0);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const resp = await apiClient.listTranscripts({
        search: search.trim() || undefined,
        language: language || undefined,
        limit: 50,
      });
      setItems(resp.items);
      setTotal(resp.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load transcript history.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, connected, language, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => void fetchHistory(), 180);
    return () => window.clearTimeout(timer);
  }, [fetchHistory]);

  const handleDelete = async (id: string) => {
    try {
      await apiClient.deleteTranscript(id);
      await fetchHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete transcript.');
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Clear all saved local transcripts? This cannot be undone.')) return;
    try {
      await apiClient.clearTranscripts();
      await fetchHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear history.');
    }
  };

  const handleCopy = async (item: TranscriptRecord) => {
    try {
      await navigator.clipboard.writeText(item.edited_text || item.original_text);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleExport = (item: TranscriptRecord) => {
    const text = item.edited_text || item.original_text;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaaniflow-${item.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="History"
        actions={
          total > 0 ? (
            <Button
              variant="danger"
              size="sm"
              icon={<Trash2 className="h-3.5 w-3.5" />}
              onClick={() => void handleClearAll()}
            >
              Clear All
            </Button>
          ) : undefined
        }
      />

      {error && <InlineAlert tone="error">{error}</InlineAlert>}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-vf-text-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            aria-label="Search transcripts"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved transcripts…"
            className="h-9 w-full rounded-[6px] border border-vf-border-strong bg-vf-surface pl-8.5 pr-3 text-[13px] text-vf-text-primary placeholder:text-vf-text-muted"
          />
        </div>
        <select
          aria-label="Filter by language"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          className="h-9 rounded-[6px] border border-vf-border-strong bg-vf-surface px-3 text-[13px] text-vf-text-primary"
        >
          <option value="">All languages</option>
          <option value="en">English</option>
          <option value="hi">Hindi</option>
          <option value="hi-en">Hinglish</option>
        </select>
      </div>

      {!connected ? (
        <div className="border-y border-vf-border">
          <EmptyState
            icon={<Clock className="h-4 w-4" />}
            title="Backend disconnected"
            description="Connect to the local backend to view or search saved SQLite transcripts."
          />
        </div>
      ) : loading && items.length === 0 ? (
        <div className="border-y border-vf-border py-10 text-center text-[12.5px] text-vf-text-muted">
          Loading transcripts…
        </div>
      ) : items.length === 0 ? (
        <div className="border-y border-vf-border">
          <EmptyState
            icon={<Clock className="h-4 w-4" />}
            title="No transcriptions recorded yet"
            description="Record from Dashboard and click Save to store transcripts locally in SQLite."
          />
        </div>
      ) : (
        <ul className="divide-y divide-vf-border border-y border-vf-border">
          {items.map((item) => (
            <li key={item.id} className="space-y-2 py-4">
              <p className="text-[13.5px] leading-[1.55] text-vf-text-primary">
                {item.edited_text || item.original_text}
              </p>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-vf-text-muted">
                <div className="font-mono tabular-nums">
                  {new Date(item.created_at).toLocaleString()} · {item.detected_language ?? 'auto'} ·{' '}
                  {item.model_id ?? 'local'} · {item.word_count} words
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Copy className="h-3.5 w-3.5" />}
                    onClick={() => void handleCopy(item)}
                  >
                    {copiedId === item.id ? 'Copied' : 'Copy'}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Download className="h-3.5 w-3.5" />}
                    onClick={() => handleExport(item)}
                  >
                    Export
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label="Delete transcript"
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => void handleDelete(item.id)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
