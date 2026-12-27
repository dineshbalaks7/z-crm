import React from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { downloadFile } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { Button } from '../components/ui/Glass';

const REPORTS = [
  { id: 'pending_enquiries', title: 'Pending Enquiries', desc: 'All unresolved enquiries awaiting follow-up or assignment.' },
  { id: 'lead_conversion', title: 'Lead Conversion', desc: 'Lead pipeline statuses, sources, and conversion breakdown.' },
  { id: 'customers', title: 'Customer Directory', desc: 'Complete list of company and individual customer profiles.' },
  { id: 'exec_performance', title: 'Sales Executive Performance', desc: 'Deals owned, won revenue, and assigned enquiries per rep.' },
  { id: 'monthly_sales', title: 'Monthly Sales Pipeline', desc: 'Opportunities and expected revenue grouped by close month.' },
  { id: 'overdue_follow_ups', title: 'Overdue Follow-ups', desc: 'Calls and meetings past their scheduled due timestamp.' },
];

export function ReportsPage() {
  const { showToast } = useToast();

  const runDownload = async (id: string, fmt: 'xlsx' | 'csv') => {
    try {
      await downloadFile(`/api/reports/export?report_type=${id}&fmt=${fmt}`, `${id}.${fmt}`);
      showToast(`${id.replace(/_/g, ' ')} (${fmt.toUpperCase()}) downloaded`);
    } catch (err: any) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Reports</h1>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          Download structured Excel and CSV exports directly from live CRM data.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {REPORTS.map((r) => (
          <div key={r.id} className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">{r.title}</h2>
              <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">{r.desc}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={() => runDownload(r.id, 'xlsx')} data-testid={`report-${r.id}-xlsx`}>
                <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
              </Button>
              <Button size="sm" variant="secondary" onClick={() => runDownload(r.id, 'csv')} data-testid={`report-${r.id}-csv`}>
                <FileText className="w-3.5 h-3.5" /> CSV
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
