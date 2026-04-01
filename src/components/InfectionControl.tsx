import React, { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot, doc, setDoc } from '../firebase';
import { handleFirestoreError, OperationType, logAuditEvent } from '../lib/firestore-utils';
import { Resident } from '../types';

interface Infection {
  id?: string;
  residentId: string;
  facilityId: string;
  type: string;
  dateIdentified: string;
  status: 'Active' | 'Resolved';
  symptoms: string;
  treatment: string;
  reportedBy: string;
  createdAt: string;
}

export default function InfectionControl({ facilityId, user }: { facilityId: string, user: any }) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [infections, setInfections] = useState<Infection[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const [type, setType] = useState('COVID-19');
  const [dateIdentified, setDateIdentified] = useState(new Date().toISOString().split('T')[0]);
  const [symptoms, setSymptoms] = useState('');
  const [treatment, setTreatment] = useState('');

  useEffect(() => {
    if (!facilityId) return;
    
    const resQ = query(collection(db, 'residents'), where('facilityId', '==', facilityId));
    const unsubRes = onSnapshot(resQ, (snapshot) => {
      const resData: Resident[] = [];
      snapshot.forEach(doc => resData.push({ id: doc.id, ...doc.data() } as Resident));
      setResidents(resData);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'residents'));

    const infQ = query(collection(db, 'infections'), where('facilityId', '==', facilityId));
    const unsubInf = onSnapshot(infQ, (snapshot) => {
      const infData: Infection[] = [];
      snapshot.forEach(doc => infData.push({ id: doc.id, ...doc.data() } as Infection));
      setInfections(infData.sort((a, b) => new Date(b.dateIdentified).getTime() - new Date(a.dateIdentified).getTime()));
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'infections'));

    return () => {
      unsubRes();
      unsubInf();
    };
  }, [facilityId]);

  const submitInfection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResidentId || !type || !dateIdentified) return;

    try {
      const infRef = doc(collection(db, 'infections'));
      await setDoc(infRef, {
        residentId: selectedResidentId,
        facilityId,
        type,
        dateIdentified,
        status: 'Active',
        symptoms,
        treatment,
        reportedBy: user.displayName || user.email,
        createdAt: new Date().toISOString()
      });
      
      await logAuditEvent('create', 'infections', infRef.id, facilityId);

      setSelectedResidentId('');
      setType('COVID-19');
      setDateIdentified(new Date().toISOString().split('T')[0]);
      setSymptoms('');
      setTreatment('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'infections');
    }
  };

  const resolveInfection = async (infId: string) => {
    try {
      await setDoc(doc(db, 'infections', infId), { status: 'Resolved' }, { merge: true });
      await logAuditEvent('update', 'infections', infId, facilityId);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'infections');
    }
  };

  const getResidentName = (id: string) => {
    const r = residents.find(res => res.id === id);
    return r ? `${r.lastName}, ${r.firstName}` : 'Unknown Resident';
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading Infection Control...</div>;

  const activeInfections = infections.filter(i => i.status === 'Active');
  const resolvedInfections = infections.filter(i => i.status === 'Resolved');

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800">Infection Control & Surveillance</h2>
        <div className="bg-red-100 text-red-800 px-3 py-1 rounded-full font-bold text-sm flex items-center gap-2">
          <span>🦠</span> {activeInfections.length} Active Cases
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="bg-slate-50 p-4 border-b border-slate-200">
              <h3 className="font-bold text-slate-800">Report New Infection</h3>
            </div>
            <form onSubmit={submitInfection} className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Resident</label>
                <select value={selectedResidentId} onChange={e => setSelectedResidentId(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" required>
                  <option value="">Select Resident...</option>
                  {residents.filter(r => r.status === 'active').map(r => (
                    <option key={r.id} value={r.id}>{r.lastName}, {r.firstName} (Room {r.room})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Infection Type</label>
                <select value={type} onChange={e => setType(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" required>
                  <option value="COVID-19">COVID-19</option>
                  <option value="Influenza">Influenza</option>
                  <option value="UTI">UTI (Urinary Tract Infection)</option>
                  <option value="C. diff">C. diff</option>
                  <option value="MRSA">MRSA</option>
                  <option value="Pneumonia">Pneumonia</option>
                  <option value="Norovirus">Norovirus</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Date Identified</label>
                <input type="date" value={dateIdentified} onChange={e => setDateIdentified(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" required />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Symptoms</label>
                <textarea value={symptoms} onChange={e => setSymptoms(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" rows={2} placeholder="Fever, cough, etc." required />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Treatment / Precautions</label>
                <textarea value={treatment} onChange={e => setTreatment(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" rows={2} placeholder="Antibiotics, Contact Precautions, etc." required />
              </div>
              <button type="submit" className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-lg transition-colors w-full">
                Report Infection
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="bg-slate-50 p-4 border-b border-slate-200 flex justify-between items-center">
              <h3 className="font-bold text-slate-800">Active Infections Line List</h3>
            </div>
            <div className="p-0 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase">
                    <th className="p-3 font-bold border-b border-slate-200">Resident</th>
                    <th className="p-3 font-bold border-b border-slate-200">Type</th>
                    <th className="p-3 font-bold border-b border-slate-200">Date</th>
                    <th className="p-3 font-bold border-b border-slate-200">Precautions</th>
                    <th className="p-3 font-bold border-b border-slate-200">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {activeInfections.length === 0 ? (
                    <tr><td colSpan={5} className="p-4 text-center text-slate-500">No active infections reported.</td></tr>
                  ) : (
                    activeInfections.map(inf => (
                      <tr key={inf.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-800">{getResidentName(inf.residentId)}</td>
                        <td className="p-3">
                          <span className="bg-red-100 text-red-800 px-2 py-1 rounded text-xs font-bold">{inf.type}</span>
                        </td>
                        <td className="p-3 text-sm text-slate-600">{new Date(inf.dateIdentified).toLocaleDateString()}</td>
                        <td className="p-3 text-sm text-slate-600 truncate max-w-[200px]">{inf.treatment}</td>
                        <td className="p-3">
                          <button onClick={() => resolveInfection(inf.id!)} className="text-xs bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold py-1 px-2 rounded transition-colors">
                            Mark Resolved
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="bg-slate-50 p-4 border-b border-slate-200">
              <h3 className="font-bold text-slate-800">Resolved Infections (Last 30 Days)</h3>
            </div>
            <div className="p-0 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase">
                    <th className="p-3 font-bold border-b border-slate-200">Resident</th>
                    <th className="p-3 font-bold border-b border-slate-200">Type</th>
                    <th className="p-3 font-bold border-b border-slate-200">Date Identified</th>
                    <th className="p-3 font-bold border-b border-slate-200">Reported By</th>
                  </tr>
                </thead>
                <tbody>
                  {resolvedInfections.length === 0 ? (
                    <tr><td colSpan={4} className="p-4 text-center text-slate-500">No resolved infections.</td></tr>
                  ) : (
                    resolvedInfections.map(inf => (
                      <tr key={inf.id} className="border-b border-slate-100 opacity-75">
                        <td className="p-3 font-bold text-slate-800">{getResidentName(inf.residentId)}</td>
                        <td className="p-3 text-sm text-slate-600">{inf.type}</td>
                        <td className="p-3 text-sm text-slate-600">{new Date(inf.dateIdentified).toLocaleDateString()}</td>
                        <td className="p-3 text-sm text-slate-600">{inf.reportedBy}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
