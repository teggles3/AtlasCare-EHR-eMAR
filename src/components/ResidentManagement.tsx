import { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot, doc, updateDoc } from '../firebase';
import { handleFirestoreError, OperationType, logAuditEvent } from '../lib/firestore-utils';
import { Resident, Order } from '../types';

export default function ResidentManagement({ facilityId, user }: { facilityId: string, user: any }) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedResident, setSelectedResident] = useState<Resident | null>(null);
  const [residentOrders, setResidentOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (!facilityId) return;
    const q = query(collection(db, 'residents'), where('facilityId', '==', facilityId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const resData: Resident[] = [];
      snapshot.forEach(doc => {
        resData.push({ id: doc.id, ...doc.data() } as Resident);
      });
      setResidents(resData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'residents');
    });
    return () => unsubscribe();
  }, [facilityId]);

  useEffect(() => {
    if (!selectedResident) {
      setResidentOrders([]);
      return;
    }
    const q = query(collection(db, 'orders'), where('residentId', '==', selectedResident.id));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const ordData: Order[] = [];
      snapshot.forEach(doc => {
        ordData.push({ id: doc.id, ...doc.data() } as Order);
      });
      setResidentOrders(ordData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'orders');
    });
    return () => unsubscribe();
  }, [selectedResident]);

  const updateRoom = async (id: string, newRoom: string) => {
    try {
      await updateDoc(doc(db, 'residents', id), { room: newRoom });
      await logAuditEvent('update', 'residents', id, facilityId);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `residents/${id}`);
    }
  };

  const updateAllergies = async (id: string, newAllergies: string) => {
    try {
      const allergiesArray = newAllergies.split(',').map(a => a.trim()).filter(a => a);
      await updateDoc(doc(db, 'residents', id), { allergies: allergiesArray });
      await logAuditEvent('update', 'residents', id, facilityId);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `residents/${id}`);
    }
  };

  const handleViewChart = async (r: Resident) => {
    setSelectedResident(r);
    // Log a read event for HIPAA auditing
    await logAuditEvent('get' as any, 'residents', r.id!, facilityId);
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading residents...</div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800">Resident Management</h2>
        <div className="bg-sky-100 text-sky-800 px-3 py-1 rounded-full font-bold text-sm">
          {residents.length} Active Residents
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-4 font-bold">Name</th>
              <th className="p-4 font-bold">DOB</th>
              <th className="p-4 font-bold">Room</th>
              <th className="p-4 font-bold">Allergies</th>
              <th className="p-4 font-bold">Status</th>
              <th className="p-4 font-bold">Code Status</th>
              <th className="p-4 font-bold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {residents.length === 0 ? (
              <tr><td colSpan={7} className="p-8 text-center text-slate-500">No residents found. Admit a patient from the Hospital Transfers tab.</td></tr>
            ) : (
              residents.map(r => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="p-4 font-bold text-slate-900">{r.lastName}, {r.firstName}</td>
                  <td className="p-4 text-slate-600">{r.dob}</td>
                  <td className="p-4">
                    <input
                      type="text"
                      defaultValue={r.room}
                      onBlur={(e) => { if(e.target.value !== r.room) updateRoom(r.id!, e.target.value) }}
                      className="border border-slate-300 rounded px-2 py-1 w-24 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                      placeholder="Assign Room"
                    />
                  </td>
                  <td className="p-4">
                    <input
                      type="text"
                      defaultValue={r.allergies?.join(', ') || ''}
                      onBlur={(e) => { if(e.target.value !== (r.allergies?.join(', ') || '')) updateAllergies(r.id!, e.target.value) }}
                      className="border border-slate-300 rounded px-2 py-1 w-48 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                      placeholder="NKA"
                    />
                  </td>
                  <td className="p-4">
                    <span className="bg-emerald-100 text-emerald-800 px-2 py-1 rounded text-xs font-bold uppercase">{r.status}</span>
                  </td>
                  <td className="p-4 text-slate-600">{r.codeStatus}</td>
                  <td className="p-4">
                    <button 
                      onClick={() => handleViewChart(r)}
                      className="text-sky-600 hover:text-sky-800 font-bold text-sm"
                    >
                      View Chart
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedResident && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <div>
                <h3 className="text-2xl font-black text-slate-800">{selectedResident.lastName}, {selectedResident.firstName}</h3>
                <div className="text-sm text-slate-500 mt-1">DOB: {selectedResident.dob} • Room: {selectedResident.room} • {selectedResident.codeStatus}</div>
                {selectedResident.allergies && selectedResident.allergies.length > 0 && (
                  <div className="mt-2 inline-block bg-red-100 text-red-800 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                    Allergies: {selectedResident.allergies.join(', ')}
                  </div>
                )}
              </div>
              <button 
                onClick={() => setSelectedResident(null)}
                className="text-slate-400 hover:text-slate-600 text-2xl font-bold w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-200 transition-colors"
              >
                ×
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1">
              <h4 className="font-bold text-slate-800 text-lg mb-4 flex items-center gap-2">
                <span className="text-xl">📋</span> Active Orders
              </h4>
              
              {residentOrders.length === 0 ? (
                <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center text-slate-500">
                  No active orders for this resident.
                </div>
              ) : (
                <div className="grid gap-3">
                  {residentOrders.map(o => (
                    <div key={o.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg shrink-0 ${o.type === 'medication' ? 'bg-sky-100 text-sky-600' : 'bg-amber-100 text-amber-600'}`}>
                        {o.type === 'medication' ? '💊' : '📋'}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-start">
                          <div>
                            <h3 className="font-bold text-slate-900">{o.name} {o.dose}</h3>
                            <div className="text-xs text-slate-600">{o.route} • {o.frequency}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs text-slate-500">Ordered by: {o.orderedBy}</div>
                          </div>
                        </div>
                        {o.instructions && <div className="mt-2 text-xs bg-slate-50 p-2 rounded text-slate-700 border border-slate-100">{o.instructions}</div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
