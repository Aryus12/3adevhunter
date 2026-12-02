import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, CalendarClock, Check } from 'lucide-react';
import { formatFirestoreDate, markNotificationRead, toggleFollowUp } from '../../lib/firestoreRepo';
import type { FollowUpRecord, Inquiry, NotificationRecord } from '../../shared/types';

export function NotificationsPage({
  notifications,
  followUps,
  inquiries,
}: {
  notifications: NotificationRecord[];
  followUps: FollowUpRecord[];
  inquiries: Inquiry[];
}) {
  const newInquiries = inquiries.filter((i) => i.status === 'Nouvelle demande');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Notifications &amp; Relances</h1>
        <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
          Alertes temps réel sur les prospects prioritaires, demandes entrantes et relances programmées.
        </p>
      </div>

      {newInquiries.length > 0 && (
        <div className="bg-[#D92332]/10 border border-[#D92332]/40 rounded-lg p-4 space-y-2">
          <div className="text-xs font-semibold text-[#D92332]">
            {newInquiries.length} nouvelle(s) demande(s) client(s) en attente
          </div>
          <div className="flex flex-wrap gap-2">
            {newInquiries.map((inq) => (
              <Link
                key={inq.id}
                to={`/inquiries/${inq.id}`}
                className="px-3 py-1.5 bg-[#191B20] border border-[#30323A] rounded text-xs hover:border-[#D92332]"
              >
                {inq.referenceCode} — {inq.firstName} {inq.lastName} ({inq.serviceType})
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#D92332]" />
            <span>Journal des alertes ({notifications.length})</span>
          </h2>
          <div className="divide-y divide-[#30323A]">
            {notifications.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#9297A1]">Aucune notification.</div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div className={n.read ? 'opacity-60' : ''}>
                    <div className="font-semibold">{n.title}</div>
                    <div className="text-[#9297A1]">{n.message}</div>
                    <div className="font-mono text-[11px] text-[#9297A1] mt-0.5">
                      {formatFirestoreDate(n.createdAt)}
                    </div>
                  </div>
                  {!n.read && (
                    <button
                      onClick={() => markNotificationRead(n.id)}
                      className="p-1.5 border border-[#30323A] rounded hover:border-[#D92332] shrink-0"
                      title="Marquer comme lu"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-3">
          <h2 className="font-display text-sm font-semibold flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[#D92332]" />
            <span>Relances programmées ({followUps.length})</span>
          </h2>
          <div className="divide-y divide-[#30323A]">
            {followUps.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#9297A1]">Aucune relance programmée.</div>
            ) : (
              followUps.map((f) => (
                <div key={f.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className={f.completed ? 'line-through opacity-60' : ''}>
                    <Link to={`/leads/${f.leadId}`} className="font-semibold hover:text-[#D92332]">
                      {f.companyName || f.leadId}
                    </Link>
                    <div className="text-[#9297A1]">
                      {f.dueDate} · {f.channel} {f.note ? `— ${f.note}` : ''}
                    </div>
                  </div>
                  <button
                    onClick={() => toggleFollowUp(f.id, !f.completed)}
                    className="px-2.5 py-1 border border-[#30323A] rounded"
                  >
                    {f.completed ? 'Rouvrir' : 'Terminer'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
