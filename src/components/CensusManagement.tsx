import { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-utils';
import { Resident } from '../types';

export default function CensusManagement({ facilityId }: { facilityId: string }) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facilityId) return;
    const q = query(collection(db, 'residents'), where('facilityId', '==', facilityId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const resData: Resident[] = [];
      snapshot.forEach(doc => resData.push({ id: doc.id, ...doc.data() } as Resident));
      setResidents(resData);
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'residents'));
    return () => unsubscribe();
  }, [facilityId]);

  if (loading) return <div className="p-8 text-center text-slate-500">Loading Census...</div>;

  const activeResidents = residents.filter(r => r.status === 'active');
  const dischargedResidents = residents.filter(r => r.status === 'discharged');

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800">Census & Bed Board</h2>
        <div className="flex gap-4">
          <div className="bg-sky-50 border border-sky-200 text-sky-800 px-4 py-2 rounded-lg text-center">
            <div className="text-sm font-bold uppercase tracking-wider">Total Active</div>
            <div className="text-2xl font-black">{activeResidents.length}</div>
          </div>
          <div className="bg-slate-50 border border-slate-200 text-slate-600 px-4 py-2 rounded-lg text-center">
            <div className="text-sm font-bold uppercase tracking-wider">Discharged</div>
            <div className="text-2xl font-black">{dischargedResidents.length}</div>
          </div>
        </div>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col h-[calc(100vh-220px)]">
          <div className="bg-sky-50 p-4 border-b border-sky-100 flex justify-between items-center">
            <h3 className="font-bold text-sky-900 text-lg">Active Residents</h3>
            <span className="bg-sky-200 text-sky-800 text-xs font-bold px-2 py-1 rounded-full">{activeResidents.length}</span>
          </div>
          <div className="overflow-y-auto flex-1 p-4 space-y-3">
            {activeResidents.length === 0 ? (
              <div className="text-center text-slate-500 p-4">No active residents.</div>
            ) : (
              activeResidents.sort((a, b) => a.room.localeCompare(b.room)).map(r => (
                <div key={r.id} className="flex justify-between items-center p-3 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors">
                  <div>
                    <div className="font-bold text-slate-900 text-lg">{r.lastName}, {r.firstName}</div>
                    <div className="text-sm text-slate-500">DOB: {r.dob}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-sky-700 text-xl">{r.room}</div>
                    <div className="text-xs text-slate-400 uppercase tracking-wider">Room</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col h-[calc(100vh-220px)]">
          <div className="bg-slate-50 p-4 border-b border-slate-200 flex justify-between items-center">
            <h3 className="font-bold text-slate-700 text-lg">Discharged Residents</h3>
            <span className="bg-slate-200 text-slate-700 text-xs font-bold px-2 py-1 rounded-full">{dischargedResidents.length}</span>
          </div>
          <div className="overflow-y-auto flex-1 p-4 space-y-3">
            {dischargedResidents.length === 0 ? (
              <div className="text-center text-slate-500 p-4">No discharged residents.</div>
            ) : (
              dischargedResidents.sort((a, b) => a.lastName.localeCompare(b.lastName)).map(r => (
                <div key={r.id} className="flex justify-between items-center p-3 border border-slate-200 rounded-lg bg-slate-50 opacity-75">
                  <div>
                    <div className="font-bold text-slate-700 text-lg">{r.lastName}, {r.firstName}</div>
                    <div className="text-sm text-slate-500">DOB: {r.dob}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-slate-500 uppercase tracking-wider bg-slate-200 px-2 py-1 rounded">Discharged</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
