import React, { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, RefreshCw, XCircle } from 'lucide-react';
import { apiRequest } from '../../lib/apiClient';

interface ConnectorItem {
  key: string;
  name: string;
  category: string;
  configured: boolean;
  statusLabel: string;
  envVar: string;
  description: string;
}

export function IntegrationsPage() {
  const [connectors, setConnectors] = useState<ConnectorItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [testingKey, setTestingKey] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, { ok: boolean; message: string }>>({});

  const loadStatuses = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ connectors: ConnectorItem[] }>('/api/integrations/status');
      setConnectors(res.connectors);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatuses();
  }, []);

  const handleTest = async (key: string) => {
    setTestingKey(key);
    try {
      const res = await apiRequest<{ ok: boolean; status: string; message: string }>('/api/integrations/test', {
        method: 'POST',
        body: JSON.stringify({ key }),
      });
      setTestResults((prev) => ({ ...prev, [key]: { ok: res.ok, message: res.message } }));
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [key]: { ok: false, message: err instanceof Error ? err.message : 'Erreur test' },
      }));
    } finally {
      setTestingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Connecteurs &amp; Intégrations API</h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
            Les clés API sont gérées exclusivement dans les Secrets côté serveur (AI Studio Secrets / Cloud Run) et
            jamais stockées en clair dans Firestore.
          </p>
        </div>
        <button
          onClick={loadStatuses}
          className="px-3.5 py-2 bg-white dark:bg-[#191B20] border border-[#30323A] rounded-md text-xs font-medium inline-flex items-center gap-1.5 self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Actualiser l’état</span>
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-[#9297A1]">Vérification des connecteurs serveur...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {connectors.map((c) => {
            const tr = testResults[c.key];
            return (
              <div
                key={c.key}
                className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="font-display font-semibold text-sm">{c.name}</div>
                    <div className="text-[11px] font-mono text-[#9297A1] mt-0.5">Secret : {c.envVar}</div>
                  </div>
                  <span
                    className={`text-xs font-medium inline-flex items-center gap-1 ${
                      c.configured ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {c.configured ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    <span>{c.statusLabel}</span>
                  </span>
                </div>

                <p className="text-xs text-[#6B7280] dark:text-[#9297A1]">{c.description}</p>

                {tr && (
                  <div className={`text-xs ${tr.ok ? 'text-emerald-400' : 'text-amber-300'}`}>{tr.message}</div>
                )}

                <div className="pt-2 border-t border-[#30323A] flex items-center justify-between">
                  <span className="text-[11px] text-[#9297A1] uppercase font-mono">{c.category}</span>
                  <button
                    onClick={() => handleTest(c.key)}
                    disabled={testingKey === c.key}
                    className="px-3 py-1.5 bg-[#202228] hover:bg-[#30323A] border border-[#30323A] text-white text-xs rounded inline-flex items-center gap-1.5"
                  >
                    {testingKey === c.key && <Loader2 className="w-3 h-3 animate-spin" />}
                    <span>Tester la connexion</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
