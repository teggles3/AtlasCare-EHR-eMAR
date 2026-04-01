import { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-utils';
import { Order, Resident } from '../types';

export default function OrdersManagement({ facilityId }: { facilityId: string }) {
  const [orders, setOrders] = useState<(Order & { residentName?: string })[]>([]);
  const [residents, setResidents] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facilityId) return;

    // Fetch residents to map IDs to names
    const resQ = query(collection(db, 'residents'), where('facilityId', '==', facilityId));
    const unsubRes = onSnapshot(resQ, (snap) => {
      const resMap: Record<string, string> = {};
      snap.forEach(doc => {
        const data = doc.data() as Resident;
        resMap[doc.id] = `${data.lastName}, ${data.firstName}`;
      });
      setResidents(resMap);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'residents');
    });

    // Fetch orders
    const ordQ = query(collection(db, 'orders'), where('facilityId', '==', facilityId));
    const unsubOrd = onSnapshot(ordQ, (snap) => {
      const ordData: Order[] = [];
      snap.forEach(doc => {
        ordData.push({ id: doc.id, ...doc.data() } as Order);
      });
      setOrders(ordData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    });

    return () => { unsubRes(); unsubOrd(); };
  }, [facilityId]);

  if (loading) return <div className="p-8 text-center text-slate-500">Loading orders...</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-slate-800">Active Orders (eMAR/eTAR)</h2>
      <div className="grid gap-4">
        {orders.length === 0 ? (
          <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center text-slate-500">
            No active orders found. Admit a patient to import their orders.
          </div>
        ) : (
          orders.map(o => (
            <div key={o.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex items-center gap-4">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl shrink-0 ${o.type === 'medication' ? 'bg-sky-100 text-sky-600' : 'bg-amber-100 text-amber-600'}`}>
                {o.type === 'medication' ? '💊' : '📋'}
              </div>
              <div className="flex-1">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-slate-900 text-lg">{o.name} {o.dose}</h3>
                    <div className="text-sm text-slate-600">{o.route} • {o.frequency}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-slate-700">{residents[o.residentId] || 'Unknown Resident'}</div>
                    <div className="text-xs text-slate-500">Ordered by: {o.orderedBy}</div>
                  </div>
                </div>
                {o.instructions && <div className="mt-2 text-sm bg-slate-50 p-2 rounded text-slate-700 border border-slate-100">{o.instructions}</div>}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
