import { Trash2 } from 'lucide-react';
import { AiAssistantBody } from '../components/assistant/AiAssistantPanel';
import { useErp } from '../store/ErpContext';
import { btnSecondaryClass } from '../components/ui/Primitives';

export function AssistantPage() {
  const { assistantMessages, setAssistantMessages, setActivePage } = useErp();

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Zyra AI Business Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Query sales, inventory, employees, finance, and pending approvals using your workspace snapshot.
          </p>
        </div>
        {assistantMessages.length > 0 ? (
          <button
            type="button"
            onClick={() => setAssistantMessages([])}
            className={btnSecondaryClass}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear History
          </button>
        ) : null}
      </div>

      <div className="flex h-[calc(100vh-13.5rem)] min-h-[480px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        <AiAssistantBody onNavigate={(page) => setActivePage(page)} />
      </div>
    </div>
  );
}
