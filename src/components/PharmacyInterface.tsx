import { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot, doc, setDoc } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-utils';
import { Order, Resident, MARLog } from '../types';

export default function PharmacyInterface({ facilityId, user }: { facilityId: string, user: any }) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [selectedResident, setSelectedResident] = useState<Resident | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [marLogs, setMarLogs] = useState<MARLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facilityId) return;
    const q = query(collection(db, 'residents'), where('facilityId', '==', facilityId), where('status', '==', 'active'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const resData: Resident[] = [];
      snapshot.forEach(doc => resData.push({ id: doc.id, ...doc.data() } as Resident));
      setResidents(resData);
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'residents'));
    return () => unsubscribe();
  }, [facilityId]);

  useEffect(() => {
    if (!selectedResident) {
      setOrders([]);
      setMarLogs([]);
      return;
    }
    const ordQ = query(collection(db, 'orders'), where('residentId', '==', selectedResident.id), where('type', '==', 'medication'));
    const unsubOrd = onSnapshot(ordQ, (snapshot) => {
      const ordData: Order[] = [];
      snapshot.forEach(doc => ordData.push({ id: doc.id, ...doc.data() } as Order));
      setOrders(ordData);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'orders'));

    const marQ = query(collection(db, 'mar_logs'), where('residentId', '==', selectedResident.id));
    const unsubMar = onSnapshot(marQ, (snapshot) => {
      const marData: MARLog[] = [];
      snapshot.forEach(doc => marData.push({ id: doc.id, ...doc.data() } as MARLog));
      setMarLogs(marData);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'mar_logs'));

    return () => { unsubOrd(); unsubMar(); };
  }, [selectedResident]);

  const logAdministration = async (orderId: string, status: 'given' | 'held' | 'refused') => {
    try {
      const logRef = doc(collection(db, 'mar_logs'));
      await setDoc(logRef, {
        residentId: selectedResident!.id,
        orderId,
        facilityId,
        administeredAt: new Date().toISOString(),
        administeredBy: user.displayName || user.email,
        status
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'mar_logs');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading eMAR...</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-slate-800">Electronic Medication Administration Record (eMAR)</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden h-[calc(100vh-200px)] flex flex-col">
          <div className="bg-slate-50 p-4 border-b border-slate-200 font-bold text-slate-700">Select Resident</div>
          <div className="overflow-y-auto flex-1 p-2 space-y-2">
            {residents.map(r => (
              <button
                key={r.id}
                onClick={() => setSelectedResident(r)}
                className={`w-full text-left p-3 rounded-lg transition-colors ${selectedResident?.id === r.id ? 'bg-sky-100 border-sky-300' : 'hover:bg-slate-50 border-transparent'} border`}
              >
                <div className="font-bold text-slate-900">{r.lastName}, {r.firstName}</div>
                <div className="text-sm text-slate-500">Room: {r.room}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden h-[calc(100vh-200px)] flex flex-col">
          {selectedResident ? (
            <>
              <div className="bg-slate-50 p-4 border-b border-slate-200">
                <h3 className="font-bold text-slate-800 text-lg">{selectedResident.lastName}, {selectedResident.firstName}</h3>
                <div className="text-sm text-slate-500">Allergies: {selectedResident.allergies?.join(', ') || 'None known'}</div>
              </div>
              <div className="overflow-y-auto flex-1 p-4 space-y-4">
                {orders.length === 0 ? (
                  <div className="text-center text-slate-500 p-8">No active medications.</div>
                ) : (
                  orders.map(o => {
                    const recentLogs = marLogs.filter(m => m.orderId === o.id).sort((a, b) => new Date(b.administeredAt).getTime() - new Date(a.administeredAt).getTime());
                    const lastGiven = recentLogs[0];

                    return (
                      <div key={o.id} className="border border-slate-200 rounded-xl p-4 shadow-sm">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h4 className="font-bold text-slate-900 text-lg">{o.name} {o.dose}</h4>
                            <div className="text-sm text-slate-600">{o.route} • {o.frequency}</div>
                            {o.instructions && <div className="text-xs mt-1 text-slate-500 italic">{o.instructions}</div>}
                          </div>
                          <div className="text-right text-xs">
                            {lastGiven ? (
                              <div className="text-slate-500">
                                Last: <span className={`font-bold ${lastGiven.status === 'given' ? 'text-emerald-600' : 'text-red-500'}`}>{lastGiven.status.toUpperCase()}</span><br/>
                                {new Date(lastGiven.administeredAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                              </div>
                            ) : (
                              <div className="text-slate-400">Not given yet</div>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => logAdministration(o.id!, 'given')} className="flex-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold py-2 rounded-lg text-sm transition-colors">Given</button>
                          <button onClick={() => logAdministration(o.id!, 'held')} className="flex-1 bg-amber-100 hover:bg-amber-200 text-amber-800 font-bold py-2 rounded-lg text-sm transition-colors">Hold</button>
                          <button onClick={() => logAdministration(o.id!, 'refused')} className="flex-1 bg-red-100 hover:bg-red-200 text-red-800 font-bold py-2 rounded-lg text-sm transition-colors">Refused</button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-full text-slate-500">
              Select a resident to view their eMAR.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
