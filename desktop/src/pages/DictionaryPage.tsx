import { useCallback, useEffect, useState } from 'react';
import { BookA, Download, Plus, Search, Trash2, Upload } from 'lucide-react';
import { Badge, Button, EmptyState, InlineAlert, PageHeader } from '../components/ui';
import type { VaaniFlowApiClient } from '../services/apiClient';
import type { CorrectionRule, DictionaryEntry } from '../types/api';

interface DictionaryPageProps {
  apiClient: VaaniFlowApiClient;
  connected: boolean;
}

export function DictionaryPage({ apiClient, connected }: DictionaryPageProps) {
  const [entries, setEntries] = useState<DictionaryEntry[]>([]);
  const [rules, setRules] = useState<CorrectionRule[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add dictionary form
  const [origWord, setOrigWord] = useState('');
  const [prefSpelling, setPrefSpelling] = useState('');
  const [category, setCategory] = useState('tech');

  // Add correction rule form
  const [wrongPhrase, setWrongPhrase] = useState('');
  const [prefText, setPrefText] = useState('');

  const loadData = useCallback(async () => {
    if (!connected) return;
    setLoading(true);
    setError(null);
    try {
      const [dictResp, corrResp] = await Promise.all([
        apiClient.listDictionary({ search: search.trim() || undefined }),
        apiClient.listCorrections(),
      ]);
      setEntries(dictResp.items);
      setRules(corrResp.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dictionary data.');
    } finally {
      setLoading(false);
    }
  }, [apiClient, connected, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddEntry = async () => {
    if (!origWord.trim() || !prefSpelling.trim()) return;
    setError(null);
    setNotice(null);
    try {
      await apiClient.createDictionaryEntry({
        original_word: origWord.trim(),
        preferred_spelling: prefSpelling.trim(),
        category,
        language: 'hi-en',
      });
      setOrigWord('');
      setPrefSpelling('');
      setNotice('Dictionary entry saved.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add entry.');
    }
  };

  const handleToggleEntry = async (entry: DictionaryEntry) => {
    try {
      await apiClient.updateDictionaryEntry(entry.id, { enabled: !entry.enabled });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update entry.');
    }
  };

  const handleDeleteEntry = async (id: string) => {
    try {
      await apiClient.deleteDictionaryEntry(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete entry.');
    }
  };

  const handleAddRule = async () => {
    if (!wrongPhrase.trim() || !prefText.trim()) return;
    setError(null);
    setNotice(null);
    try {
      await apiClient.createCorrection({
        wrong_phrase: wrongPhrase.trim(),
        preferred_text: prefText.trim(),
        language: 'hi-en',
        priority: 100,
      });
      setWrongPhrase('');
      setPrefText('');
      setNotice('Correction rule saved.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add correction rule.');
    }
  };

  const handleToggleRule = async (rule: CorrectionRule) => {
    try {
      await apiClient.updateCorrection(rule.id, { enabled: !rule.enabled });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update rule.');
    }
  };

  const handleDeleteRule = async (id: string) => {
    try {
      await apiClient.deleteCorrection(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete rule.');
    }
  };

  const handleExport = async () => {
    try {
      const data = await apiClient.exportDictionary();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'vaaniflow-dictionary.json';
      a.click();
      URL.revokeObjectURL(url);
      setNotice(`Exported ${data.count} entries.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setNotice(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { entries?: Array<Partial<DictionaryEntry>> };
      const list = Array.isArray(parsed) ? parsed : parsed.entries ?? [];
      const res = await apiClient.importDictionary(list);
      setNotice(`Imported ${res.added} entries (${res.skipped} skipped).`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON file.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personal Dictionary"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={!connected}
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={() => void handleExport()}
            >
              Export
            </Button>
            <label className="inline-flex cursor-pointer items-center">
              <span className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-vf-border-strong bg-vf-surface px-2.5 text-[12px] font-medium text-vf-text-primary hover:bg-vf-surface-elevated">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Import
              </span>
              <input
                type="file"
                accept="application/json"
                className="sr-only"
                disabled={!connected}
                onChange={(e) => {
                  void handleImportFile(e.target.files?.[0]);
                  e.currentTarget.value = '';
                }}
              />
            </label>
          </div>
        }
      />

      {!connected && (
        <InlineAlert tone="warning">
          Backend disconnected. Connect to manage your local SQLite dictionary.
        </InlineAlert>
      )}
      {error && <InlineAlert tone="error">{error}</InlineAlert>}
      {notice && <InlineAlert tone="success">{notice}</InlineAlert>}

      {/* Add dictionary entry */}
      <section aria-label="Add dictionary entry" className="space-y-2.5">
        <h2 className="text-[11px] font-medium uppercase tracking-[0.08em] text-vf-text-muted">
          Custom Vocabulary
        </h2>
        <div className="grid gap-2 sm:grid-cols-12">
          <input
            aria-label="Spoken phrase"
            value={origWord}
            onChange={(e) => setOrigWord(e.target.value)}
            placeholder="Heard as (e.g. fast api)"
            className="h-8.5 rounded-[6px] border border-vf-border-strong bg-vf-surface px-2.5 text-[12.5px] text-vf-text-primary sm:col-span-4"
          />
          <input
            aria-label="Preferred spelling"
            value={prefSpelling}
            onChange={(e) => setPrefSpelling(e.target.value)}
            placeholder="Output as (e.g. FastAPI)"
            className="h-8.5 rounded-[6px] border border-vf-border-strong bg-vf-surface px-2.5 text-[12.5px] text-vf-text-primary sm:col-span-4"
          />
          <select
            aria-label="Entry category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-8.5 rounded-[6px] border border-vf-border-strong bg-vf-surface px-2.5 text-[12.5px] text-vf-text-primary sm:col-span-2"
          >
            <option value="tech">Tech</option>
            <option value="name">Name</option>
            <option value="brand">Brand</option>
            <option value="general">General</option>
          </select>
          <Button
            variant="primary"
            size="sm"
            className="sm:col-span-2"
            disabled={!connected || !origWord.trim() || !prefSpelling.trim()}
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => void handleAddEntry()}
          >
            Add
          </Button>
        </div>

        <div className="relative max-w-xs">
          <Search
            className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-vf-text-muted"
            aria-hidden="true"
          />
          <input
            aria-label="Search dictionary"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter entries…"
            className="h-8.5 w-full rounded-[6px] border border-vf-border bg-vf-surface pl-8 pr-2.5 text-[12.5px] text-vf-text-primary"
          />
        </div>

        <div className="border-y border-vf-border">
          {entries.length === 0 ? (
            <EmptyState
              icon={<BookA className="h-4 w-4" />}
              title={loading ? 'Loading dictionary…' : 'No custom entries yet'}
              description="Add technical terms, names, or brands so local refinement applies them safely on word boundaries."
            />
          ) : (
            <ul className="divide-y divide-vf-border">
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-[12.5px]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleEntry(entry)}
                      className="text-[11px] font-mono text-vf-text-muted hover:text-vf-text-primary"
                    >
                      {entry.enabled ? 'ON' : 'OFF'}
                    </button>
                    <span className="text-vf-text-secondary">{entry.original_word}</span>
                    <span className="text-vf-text-muted" aria-hidden="true">→</span>
                    <span className="font-medium text-vf-text-primary">
                      {entry.preferred_spelling}
                    </span>
                    <Badge tone="neutral">{entry.category}</Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => void handleDeleteEntry(entry.id)}
                  >
                    Delete
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Correction Rules */}
      <section aria-label="Correction rules" className="space-y-2.5">
        <h2 className="text-[11px] font-medium uppercase tracking-[0.08em] text-vf-text-muted">
          Deterministic Correction Rules
        </h2>
        <div className="grid gap-2 sm:grid-cols-12">
          <input
            aria-label="Wrong phrase"
            value={wrongPhrase}
            onChange={(e) => setWrongPhrase(e.target.value)}
            placeholder="Match phrase (e.g. post gres)"
            className="h-8.5 rounded-[6px] border border-vf-border-strong bg-vf-surface px-2.5 text-[12.5px] text-vf-text-primary sm:col-span-5"
          />
          <input
            aria-label="Preferred replacement"
            value={prefText}
            onChange={(e) => setPrefText(e.target.value)}
            placeholder="Replace with (e.g. PostgreSQL)"
            className="h-8.5 rounded-[6px] border border-vf-border-strong bg-vf-surface px-2.5 text-[12.5px] text-vf-text-primary sm:col-span-5"
          />
          <Button
            variant="secondary"
            size="sm"
            className="sm:col-span-2"
            disabled={!connected || !wrongPhrase.trim() || !prefText.trim()}
            icon={<Plus className="h-3.5 w-3.5" />}
            onClick={() => void handleAddRule()}
          >
            Add Rule
          </Button>
        </div>

        {rules.length > 0 && (
          <ul className="divide-y divide-vf-border border-y border-vf-border">
            {rules.map((rule) => (
              <li
                key={rule.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-[12.5px]"
              >
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleToggleRule(rule)}
                    className="font-mono text-[11px] text-vf-text-muted hover:text-vf-text-primary"
                  >
                    {rule.enabled ? 'ON' : 'OFF'}
                  </button>
                  <span className="text-vf-text-secondary">{rule.wrong_phrase}</span>
                  <span className="text-vf-text-muted" aria-hidden="true">→</span>
                  <span className="font-medium text-vf-text-primary">{rule.preferred_text}</span>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Trash2 className="h-3.5 w-3.5" />}
                  onClick={() => void handleDeleteRule(rule.id)}
                >
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
