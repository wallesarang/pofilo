import React from 'react';
import { RefreshCw } from 'lucide-react';
import { SkeletonTableRow } from './SkeletonLoader';

export default function MessageLogs({ logs, loading, onRefresh }) {
  const getStatusBadge = (status) => {
    switch (status) {
      case 'delivered':
        return (
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#0F9B4B]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#25D366]" />
            Delivered
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-amber-700">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Quota Limit
          </span>
        );
      case 'failed':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-red-600">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
            Failed
          </span>
        );
    }
  };

  return (
    <div className="border border-[#E5E5E5] rounded-xl p-8 bg-white shadow-sm space-y-6">
      <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-5">
        <div>
          <h2 className="font-sans text-2xl text-[#1A1916]">Message Logs</h2>
          <p className="text-[13px] text-[#6B6860] font-light mt-1">
            Realtime log of all outbound messages sent via your account.
          </p>
        </div>

        <button
          onClick={onRefresh}
          className="p-2 rounded-md border border-[#E5E5E5] hover:border-[#B0AEA8] text-[#6B6860] hover:text-[#1A1916] transition-colors"
          title="Refresh Logs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5E5E5] font-mono uppercase text-[#B0AEA8] font-light">
              <th className="pb-3 px-4">Status</th>
              <th className="pb-3 px-4">Recipient</th>
              <th className="pb-3 px-4">Message</th>
              <th className="pb-3 px-4">Time</th>
              <th className="pb-3 px-4">Message ID</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5] font-mono">
            {loading ? (
              <>
                <SkeletonTableRow cols={5} />
                <SkeletonTableRow cols={5} />
              </>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[#B0AEA8] font-sans font-light">
                  No messages logged yet. Use the dispatch playground or cURL endpoint to send your first message.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} className="hover:bg-[#FAFAFA] transition-colors">
                  <td className="py-3 px-4">{getStatusBadge(log.status)}</td>
                  <td className="py-3 px-4 text-[#1A1916] font-medium">{log.recipient}</td>
                  <td className="py-3 px-4 text-[#6B6860] font-sans max-w-xs truncate font-light">
                    {log.message_preview}
                  </td>
                  <td className="py-3 px-4 text-[#B0AEA8]">
                    {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="py-3 px-4 text-[#B0AEA8] text-[11px] truncate max-w-[120px]">
                    {log.message_id || log.error || 'N/A'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
