import React, { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot, doc, setDoc } from '../firebase';
import { handleFirestoreError, OperationType, logAuditEvent } from '../lib/firestore-utils';
import { Resident } from '../types';

interface MDSAssessment {
  id?: string;
  residentId: string;
  facilityId: string;
  type: 'Admission' | 'Quarterly' | 'Annual' | 'Significant Change' | 'Discharge';
  status: 'In Progress' | 'Completed' | 'Submitted';
  ardDate: string; // Assessment Reference Date
  cognitiveScore: number; // BIMS Score (0-15)
  phq9Score: number; // Depression Score (0-27)
  adlScore: number; // ADL Score (0-16)
  completedBy: string;
  createdAt: string;
}

export default function MDSAssessments({ facilityId, user }: { facilityId: string, user: any }) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [assessments, setAssessments] = useState<MDSAssessment[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [selectedResidentId, setSelectedResidentId] = useState('');
  const [type, setType] = useState<'Admission' | 'Quarterly' | 'Annual' | 'Significant Change' | 'Discharge'>('Admission');
  const [ardDate, setArdDate] = useState(new Date().toISOString().split('T')[0]);
  const [cognitiveScore, setCognitiveScore] = useState(15);
  const [phq9Score, setPhq9Score] = useState(0);
  const [adlScore, setAdlScore] = useState(0);

  useEffect(() => {
    if (!facilityId) return;
    
    const resQ = query(collection(db, 'residents'), where('facilityId', '==', facilityId));
    const unsubRes = onSnapshot(resQ, (snapshot) => {
      const resData: Resident[] = [];
      snapshot.forEach(doc => resData.push({ id: doc.id, ...doc.data() } as Resident));
      setResidents(resData);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'residents'));

    const mdsQ = query(collection(db, 'mds_assessments'), where('facilityId', '==', facilityId));
    const unsubMds = onSnapshot(mdsQ, (snapshot) => {
      const mdsData: MDSAssessment[] = [];
      snapshot.forEach(doc => mdsData.push({ id: doc.id, ...doc.data() } as MDSAssessment));
      setAssessments(mdsData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'mds_assessments'));

    return () => {
      unsubRes();
      unsubMds();
    };
  }, [facilityId]);

  const submitAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResidentId || !type || !ardDate) return;

    try {
      const mdsRef = doc(collection(db, 'mds_assessments'));
      await setDoc(mdsRef, {
        residentId: selectedResidentId,
        facilityId,
        type,
        status: 'In Progress',
        ardDate,
        cognitiveScore,
        phq9Score,
        adlScore,
        completedBy: user.displayName || user.email,
        createdAt: new Date().toISOString()
      });
      
      await logAuditEvent('create', 'mds_assessments', mdsRef.id, facilityId);

      setSelectedResidentId('');
      setType('Admission');
      setArdDate(new Date().toISOString().split('T')[0]);
      setCognitiveScore(15);
      setPhq9Score(0);
      setAdlScore(0);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'mds_assessments');
    }
  };

  const updateStatus = async (id: string, newStatus: 'Completed' | 'Submitted') => {
    try {
      await setDoc(doc(db, 'mds_assessments', id), { status: newStatus }, { merge: true });
      await logAuditEvent('update', 'mds_assessments', id, facilityId);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'mds_assessments');
    }
  };

  const getResidentName = (id: string) => {
    const r = residents.find(res => res.id === id);
    return r ? `${r.lastName}, ${r.firstName}` : 'Unknown Resident';
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading MDS Assessments...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800">MDS 3.0 Assessments</h2>
        <div className="bg-sky-100 text-sky-800 px-3 py-1 rounded-full font-bold text-sm flex items-center gap-2">
          <span>📋</span> CMS Compliant
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="bg-slate-50 p-4 border-b border-slate-200">
              <h3 className="font-bold text-slate-800">New Assessment</h3>
            </div>
            <form onSubmit={submitAssessment} className="p-4 space-y-4">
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
                <label className="block text-sm font-bold text-slate-700 mb-1">Assessment Type</label>
                <select value={type} onChange={e => setType(e.target.value as any)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" required>
                  <option value="Admission">Admission (5-Day)</option>
                  <option value="Quarterly">Quarterly</option>
                  <option value="Annual">Annual</option>
                  <option value="Significant Change">Significant Change</option>
                  <option value="Discharge">Discharge</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">ARD (Assessment Reference Date)</label>
                <input type="date" value={ardDate} onChange={e => setArdDate(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" required />
              </div>
              
              <div className="border-t border-slate-200 pt-4 mt-4">
                <h4 className="font-bold text-slate-700 text-sm mb-3">Key Indicators</h4>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">BIMS Score (0-15)</label>
                    <input type="number" min="0" max="15" value={cognitiveScore} onChange={e => setCognitiveScore(Number(e.target.value))} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" required />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">PHQ-9 Score (0-27)</label>
                    <input type="number" min="0" max="27" value={phq9Score} onChange={e => setPhq9Score(Number(e.target.value))} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" required />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">ADL Score (0-16)</label>
                    <input type="number" min="0" max="16" value={adlScore} onChange={e => setAdlScore(Number(e.target.value))} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" required />
                  </div>
                </div>
              </div>

              <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 px-4 rounded-lg transition-colors w-full mt-4">
                Start Assessment
              </button>
            </form>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="bg-slate-50 p-4 border-b border-slate-200 flex justify-between items-center">
              <h3 className="font-bold text-slate-800">Recent Assessments</h3>
            </div>
            <div className="p-0 overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs uppercase">
                    <th className="p-3 font-bold border-b border-slate-200">Resident</th>
                    <th className="p-3 font-bold border-b border-slate-200">Type</th>
                    <th className="p-3 font-bold border-b border-slate-200">ARD</th>
                    <th className="p-3 font-bold border-b border-slate-200">Status</th>
                    <th className="p-3 font-bold border-b border-slate-200">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {assessments.length === 0 ? (
                    <tr><td colSpan={5} className="p-4 text-center text-slate-500">No assessments found.</td></tr>
                  ) : (
                    assessments.map(mds => (
                      <tr key={mds.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-800">{getResidentName(mds.residentId)}</td>
                        <td className="p-3 text-sm text-slate-600">{mds.type}</td>
                        <td className="p-3 text-sm text-slate-600">{new Date(mds.ardDate).toLocaleDateString()}</td>
                        <td className="p-3">
                          <span className={`px-2 py-1 rounded text-xs font-bold ${
                            mds.status === 'In Progress' ? 'bg-amber-100 text-amber-800' :
                            mds.status === 'Completed' ? 'bg-sky-100 text-sky-800' :
                            'bg-emerald-100 text-emerald-800'
                          }`}>
                            {mds.status}
                          </span>
                        </td>
                        <td className="p-3 flex gap-2">
                          {mds.status === 'In Progress' && (
                            <button onClick={() => updateStatus(mds.id!, 'Completed')} className="text-xs bg-sky-100 hover:bg-sky-200 text-sky-800 font-bold py-1 px-2 rounded transition-colors">
                              Mark Complete
                            </button>
                          )}
                          {mds.status === 'Completed' && (
                            <button onClick={() => updateStatus(mds.id!, 'Submitted')} className="text-xs bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold py-1 px-2 rounded transition-colors">
                              Submit to CMS
                            </button>
                          )}
                        </td>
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
