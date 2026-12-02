import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { updateLead } from '../../lib/firestoreRepo';
import { LEAD_STATUSES } from '../../shared/constants';
import type { Lead, LeadStatus } from '../../shared/types';

export function KanbanPage({ leads, demoMode }: { leads: Lead[]; demoMode: boolean }) {
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const visibleLeads = useMemo(
    () => leads.filter((l) => !l.archived && (demoMode ? l.isDemo === true : l.isDemo !== true)),
    [leads, demoMode]
  );

  const handleDrop = async (status: LeadStatus) => {
    if (!draggingId) return;
    await updateLead(draggingId, { status });
    setDraggingId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Pipeline Kanban</h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
            Glissez-déposez les prospects entre les 12 étapes du cycle commercial.
          </p>
        </div>
        <Link
          to="/crm"
          className="px-3 py-2 bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] text-xs font-medium rounded-md"
        >
          Vue Tableau
        </Link>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {LEAD_STATUSES.map((status) => {
          const colLeads = visibleLeads.filter((l) => l.status === status);
          return (
            <div
              key={status}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(status)}
              className="w-72 shrink-0 bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg flex flex-col max-h-[75vh]"
            >
              <div className="px-3.5 py-3 border-b border-[#E2E4E9] dark:border-[#30323A] flex items-center justify-between">
                <span className="text-xs font-semibold truncate">{status}</span>
                <span className="font-mono tabular-nums text-xs text-[#9297A1]">{colLeads.length}</span>
              </div>

              <div className="p-2.5 space-y-2.5 overflow-y-auto flex-1">
                {colLeads.length === 0 ? (
                  <div className="py-6 text-center text-[11px] text-[#9297A1]">Aucun prospect</div>
                ) : (
                  colLeads.map((lead) => (
                    <div
                      key={lead.id}
                      draggable
                      onDragStart={() => setDraggingId(lead.id)}
                      className="p-3 bg-[#F9FAFB] dark:bg-[#202228] border border-[#E2E4E9] dark:border-[#30323A] rounded-md space-y-2 cursor-grab active:cursor-grabbing hover:border-[#D92332] transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/leads/${lead.id}`}
                          className="text-xs font-semibold hover:text-[#D92332] leading-snug"
                        >
                          {lead.companyName}
                        </Link>
                        <span className="font-mono tabular-nums text-xs font-bold text-[#D92332] shrink-0">
                          {lead.score}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#9297A1] truncate">
                        {lead.country} · {lead.recommendedService || 'À qualifier'}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
