import React, { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot, doc, setDoc, updateDoc } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-utils';
import { IncidentReport, Resident } from '../types';

export default function IncidentReports({ facilityId, user }: { facilityId: string, user: any }) {
  const [incidents, setIncidents] = useState<IncidentReport[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [type, setType] = useState<'Fall' | 'Medication Error' | 'Behavioral' | 'Other'>('Fall');
  const [severity, setSeverity] = useState<'Low' | 'Medium' | 'High' | 'Critical'>('Medium');
  const [description, setDescription] = useState('');
  const [residentId, setResidentId] = useState('');

  useEffect(() => {
    if (!facilityId) return;
    
    // Fetch residents for dropdown
    const resQ = query(collection(db, 'residents'), where('facilityId', '==', facilityId));
    const unsubRes = onSnapshot(resQ, (snapshot) => {
      const resData: Resident[] = [];
      snapshot.forEach(doc => resData.push({ id: doc.id, ...doc.data() } as Resident));
      setResidents(resData);
    });

    // Fetch incidents
    const incQ = query(collection(db, 'incidents'), where('facilityId', '==', facilityId));
    const unsubInc = onSnapshot(incQ, (snapshot) => {
      const incData: IncidentReport[] = [];
      snapshot.forEach(doc => incData.push({ id: doc.id, ...doc.data() } as IncidentReport));
      setIncidents(incData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'incidents'));
    
    return () => { unsubRes(); unsubInc(); };
  }, [facilityId]);

  const submitIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    try {
      const incRef = doc(collection(db, 'incidents'));
      await setDoc(incRef, {
        facilityId,
        residentId: residentId || null,
        incidentDate: new Date().toISOString(),
        reportedBy: user.displayName || user.email,
        type,
        severity,
        description,
        status: 'Open',
        createdAt: new Date().toISOString()
      });
      setDescription('');
      setResidentId('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'incidents');
    }
  };

  const updateStatus = async (id: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'incidents', id), { status: newStatus });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `incidents/${id}`);
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading Incident Reports...</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-slate-800">Incident Reports</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden h-fit">
          <div className="bg-slate-50 p-4 border-b border-slate-200 font-bold text-slate-700">Report New Incident</div>
          <form onSubmit={submitIncident} className="p-4 space-y-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Type of Incident</label>
              <select value={type} onChange={e => setType(e.target.value as any)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                <option value="Fall">Fall</option>
                <option value="Medication Error">Medication Error</option>
                <option value="Behavioral">Behavioral</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Severity</label>
              <select value={severity} onChange={e => setSeverity(e.target.value as any)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Involved Resident (Optional)</label>
              <select value={residentId} onChange={e => setResidentId(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                <option value="">None / N/A</option>
                {residents.map(r => (
                  <option key={r.id} value={r.id}>{r.lastName}, {r.firstName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Description</label>
              <textarea 
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                rows={5}
                placeholder="Describe what happened, who was involved, and immediate actions taken..."
                required
              />
            </div>
            <button type="submit" className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg transition-colors w-full">
              Submit Incident
            </button>
          </form>
        </div>

        <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden h-[calc(100vh-200px)] flex flex-col">
          <div className="bg-slate-50 p-4 border-b border-slate-200 font-bold text-slate-700">Incident Log</div>
          <div className="overflow-y-auto flex-1 p-4 space-y-4">
            {incidents.length === 0 ? (
              <div className="text-center text-slate-500 p-8">No incidents reported.</div>
            ) : (
              incidents.map(inc => {
                const res = residents.find(r => r.id === inc.residentId);
                return (
                  <div key={inc.id} className="border border-slate-200 rounded-xl p-4 shadow-sm">
                    <div className="flex justify-between items-start mb-3 border-b border-slate-100 pb-2">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${
                            inc.severity === 'Critical' ? 'bg-red-100 text-red-800' :
                            inc.severity === 'High' ? 'bg-orange-100 text-orange-800' :
                            inc.severity === 'Medium' ? 'bg-amber-100 text-amber-800' :
                            'bg-emerald-100 text-emerald-800'
                          }`}>
                            {inc.severity}
                          </span>
                          <h4 className="font-bold text-slate-900 text-lg">{inc.type}</h4>
                        </div>
                        <div className="text-sm text-slate-500">
                          {new Date(inc.incidentDate).toLocaleString()} • Reported by: {inc.reportedBy}
                        </div>
                        {res && <div className="text-sm font-bold text-sky-700 mt-1">Resident: {res.lastName}, {res.firstName}</div>}
                      </div>
                      <div className="text-right">
                        <select
                          value={inc.status}
                          onChange={(e) => updateStatus(inc.id!, e.target.value)}
                          className={`border rounded-lg px-2 py-1 text-sm font-bold outline-none ${
                            inc.status === 'Open' ? 'border-red-300 text-red-700 bg-red-50' :
                            inc.status === 'Under Review' ? 'border-amber-300 text-amber-700 bg-amber-50' :
                            'border-emerald-300 text-emerald-700 bg-emerald-50'
                          }`}
                        >
                          <option value="Open">Open</option>
                          <option value="Under Review">Under Review</option>
                          <option value="Closed">Closed</option>
                        </select>
                      </div>
                    </div>
                    <div className="text-slate-700 text-sm whitespace-pre-wrap">{inc.description}</div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
