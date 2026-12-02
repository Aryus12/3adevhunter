import React, { useMemo, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { formatFirestoreDate } from '../../lib/firestoreRepo';
import type { Company } from '../../shared/types';

export function CompaniesPage({ companies, demoMode }: { companies: Company[]; demoMode: boolean }) {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return companies
      .filter((c) => (demoMode ? c.isDemo === true : c.isDemo !== true))
      .filter((c) => {
        if (!q) return true;
        return `${c.name} ${c.country} ${c.city || ''} ${c.sector || ''}`.toLowerCase().includes(q);
      });
  }, [companies, demoMode, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Entreprises découvertes</h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
            {filtered.length} organisation(s) référencées avec traçabilité de source.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#9297A1] absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrer par nom, pays, secteur..."
            className="w-full pl-9 pr-3 py-2 bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-xs"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F9FAFB] dark:bg-[#202228] border-b border-[#E2E4E9] dark:border-[#30323A] text-[#9297A1]">
              <tr>
                <th className="py-3 px-4 font-medium">Entreprise</th>
                <th className="py-3 px-4 font-medium">Pays / Ville</th>
                <th className="py-3 px-4 font-medium">Secteur</th>
                <th className="py-3 px-4 font-medium">Site web</th>
                <th className="py-3 px-4 font-medium">Source</th>
                <th className="py-3 px-4 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E4E9] dark:divide-[#30323A]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#9297A1]">
                    Aucune entreprise enregistrée.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F9FAFB] dark:hover:bg-[#202228]/60">
                    <td className="py-3 px-4 font-medium text-sm">{c.name}</td>
                    <td className="py-3 px-4">
                      {c.country} {c.city ? `· ${c.city}` : ''}
                    </td>
                    <td className="py-3 px-4 text-[#9297A1]">{c.sector || '—'}</td>
                    <td className="py-3 px-4">
                      {c.website ? (
                        <a
                          href={c.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#D92332] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Visiter</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-[#9297A1]">Non détecté</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#9297A1]">{c.source || '—'}</td>
                    <td className="py-3 px-4 font-mono text-[#9297A1]">{formatFirestoreDate(c.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
