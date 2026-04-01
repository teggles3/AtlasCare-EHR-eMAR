import React, { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot, doc, setDoc } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-utils';
import { ShiftReport } from '../types';

export default function ShiftReporting({ facilityId, user }: { facilityId: string, user: any }) {
  const [reports, setReports] = useState<ShiftReport[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [shift, setShift] = useState<'Day' | 'Evening' | 'Night'>('Day');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!facilityId) return;
    const q = query(collection(db, 'shift_reports'), where('facilityId', '==', facilityId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const reportData: ShiftReport[] = [];
      snapshot.forEach(doc => reportData.push({ id: doc.id, ...doc.data() } as ShiftReport));
      setReports(reportData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'shift_reports'));
    return () => unsubscribe();
  }, [facilityId]);

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) return;

    try {
      const reportRef = doc(collection(db, 'shift_reports'));
      await setDoc(reportRef, {
        facilityId,
        shift,
        date: new Date().toISOString().split('T')[0],
        reportedBy: user.displayName || user.email,
        notes,
        createdAt: new Date().toISOString()
      });
      setNotes('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'shift_reports');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading Shift Reports...</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-slate-800">Shift-to-Shift Reporting</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden h-fit">
          <div className="bg-slate-50 p-4 border-b border-slate-200 font-bold text-slate-700">New Shift Report</div>
          <form onSubmit={submitReport} className="p-4 space-y-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Shift</label>
              <select value={shift} onChange={e => setShift(e.target.value as any)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                <option value="Day">Day (0700 - 1500)</option>
                <option value="Evening">Evening (1500 - 2300)</option>
                <option value="Night">Night (2300 - 0700)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Handoff Notes</label>
              <textarea 
                value={notes}
                onChange={e => setNotes(e.target.value)}
                className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                rows={8}
                placeholder="Enter critical updates, pending labs, new admissions, or behavioral issues..."
                required
              />
            </div>
            <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 px-4 rounded-lg transition-colors w-full">
              Submit Report
            </button>
          </form>
        </div>

        <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden h-[calc(100vh-200px)] flex flex-col">
          <div className="bg-slate-50 p-4 border-b border-slate-200 font-bold text-slate-700">Recent Reports</div>
          <div className="overflow-y-auto flex-1 p-4 space-y-4">
            {reports.length === 0 ? (
              <div className="text-center text-slate-500 p-8">No shift reports found.</div>
            ) : (
              reports.map(report => (
                <div key={report.id} className="border border-slate-200 rounded-xl p-4 shadow-sm">
                  <div className="flex justify-between items-start mb-3 border-b border-slate-100 pb-2">
                    <div>
                      <h4 className="font-bold text-slate-900 text-lg">{report.date} • {report.shift} Shift</h4>
                      <div className="text-sm text-slate-500">Reported by: {report.reportedBy}</div>
                    </div>
                    <div className="text-xs text-slate-400">
                      {new Date(report.createdAt).toLocaleTimeString()}
                    </div>
                  </div>
                  <div className="text-slate-700 text-sm whitespace-pre-wrap">{report.notes}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
