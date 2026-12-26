import { ArrowRight } from '@phosphor-icons/react';
import type { AppNotification, NavSection } from '../types';

export function NotificationsView({
  notifications,
  onNavigate,
}: {
  notifications: AppNotification[];
  onNavigate: (section: NavSection) => void;
}) {
  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#0D1B2A]">
          Notifications
        </h1>
        <p className="mt-2.5 text-[#475569]">
          Workspace reminders derived from your tracked applications, saved items, and setup status.
        </p>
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
              <button
                type="button"
                onClick={() => onNavigate(n.actionSection)}
                className="group inline-flex items-center gap-1.5 text-sm font-medium text-[#7D5E21] hover:text-[#0D1B2A] min-h-[44px] shrink-0 whitespace-nowrap"
              >
                Open module
                <ArrowRight className="w-4 h-4 ixora-btn-arrow" weight="regular" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
