import { ArrowRight, X } from '@phosphor-icons/react';
import type { AppNotification, NavSection } from '../types';

export function NotificationsView({
  notifications,
  dismissedCount,
  onDismiss,
  onRestoreAll,
  onNavigate,
}: {
  notifications: AppNotification[];
  dismissedCount: number;
  onDismiss: (id: string) => void;
  onRestoreAll: () => void;
  onNavigate: (section: NavSection) => void;
}) {
  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#0D1B2A]">
            Notifications
          </h1>
          <p className="mt-2.5 text-[#475569]">
            Workspace reminders derived from your tracked applications, saved items, and setup status.
          </p>
        </div>
        {dismissedCount > 0 && (
          <button
            type="button"
            onClick={onRestoreAll}
            className="text-xs font-medium text-[#7D5E21] hover:text-[#0D1B2A] min-h-[44px] px-3 whitespace-nowrap"
          >
            Restore dismissed ({dismissedCount})
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="bg-[#F0F2F5] p-8 text-sm text-[#475569]">
          All caught up. Track opportunities or save briefs to see reminders here.
        </div>
      ) : (
        <div className="divide-y divide-[#D5D9DF]">
          {notifications.map((n) => (
            <div
              key={n.id}
              className="py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
            >
              <div className="space-y-1">
                <h2 className="font-display text-base font-medium text-[#0D1B2A]">
                  {n.title}
                </h2>
                <p className="text-sm text-[#475569]">{n.detail}</p>
                <p className="text-xs text-[#475569] tabular-nums">{n.dateLabel}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate(n.actionSection)}
                  className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#7D5E21] hover:text-[#0D1B2A] min-h-[44px] px-2 whitespace-nowrap"
                >
                  Open module
                  <ArrowRight className="w-4 h-4 ixora-btn-arrow" weight="regular" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDismiss(n.id)}
                  aria-label={`Dismiss notification: ${n.title}`}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#475569] hover:text-[#0D1B2A]"
                >
                  <X className="w-4 h-4" weight="regular" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
