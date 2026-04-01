import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { Resident, MedicationOrder } from '../types';
import { handleFirestoreError, OperationType, logAuditEvent } from '../lib/firestore-utils';

interface MARProps {
  facilityId: string;
  user: any;
}

interface MARRecord {
  id?: string;
  orderId: string;
  residentId: string;
  facilityId: string;
  administeredAt: string;
  administeredBy: string;
  status: 'Given' | 'Refused' | 'Held' | 'Missed';
  notes?: string;
}

export default function MAR({ facilityId, user }: MARProps) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [selectedResident, setSelectedResident] = useState<Resident | null>(null);
  const [orders, setOrders] = useState<MedicationOrder[]>([]);
  const [marRecords, setMarRecords] = useState<MARRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state for administration
  const [selectedOrder, setSelectedOrder] = useState<MedicationOrder | null>(null);
  const [adminStatus, setAdminStatus] = useState<'Given' | 'Refused' | 'Held' | 'Missed'>('Given');
  const [adminNotes, setAdminNotes] = useState('');

  useEffect(() => {
    if (!facilityId) return;

    const q = query(collection(db, 'residents'), where('facilityId', '==', facilityId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const resData: Resident[] = [];
      snapshot.forEach((doc) => resData.push({ id: doc.id, ...doc.data() } as Resident));
      setResidents(resData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'residents');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [facilityId]);

  useEffect(() => {
    if (!selectedResident) {
      setOrders([]);
      setMarRecords([]);
      return;
    }

    // Fetch active medication orders
    const ordersQuery = query(
      collection(db, 'orders'),
      where('residentId', '==', selectedResident.id),
      where('type', '==', 'Medication'),
      where('status', '==', 'Active')
    );

    const unsubscribeOrders = onSnapshot(ordersQuery, (snapshot) => {
      const ordersData: MedicationOrder[] = [];
      snapshot.forEach((doc) => ordersData.push({ id: doc.id, ...doc.data() } as MedicationOrder));
      setOrders(ordersData);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'orders');
    });

    // Fetch MAR records for today
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const marQuery = query(
      collection(db, 'mar_records'),
      where('residentId', '==', selectedResident.id)
    );

    const unsubscribeMar = onSnapshot(marQuery, (snapshot) => {
      const recordsData: MARRecord[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data() as MARRecord;
        // Client-side filtering for today's records to avoid complex indexes
        const recordDate = new Date(data.administeredAt);
        if (recordDate >= today) {
          recordsData.push({ id: doc.id, ...data });
        }
      });
      // Sort descending by time
      recordsData.sort((a, b) => new Date(b.administeredAt).getTime() - new Date(a.administeredAt).getTime());
      setMarRecords(recordsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'mar_records');
    });

    logAuditEvent(user.uid, user.email || 'unknown', 'read', 'mar_records', `Viewed MAR for resident ${selectedResident.id}`);

    return () => {
      unsubscribeOrders();
      unsubscribeMar();
    };
  }, [selectedResident, user]);

  const handleAdminister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder || !selectedResident) return;

    try {
      const record: MARRecord = {
        orderId: selectedOrder.id!,
        residentId: selectedResident.id!,
        facilityId,
        administeredAt: new Date().toISOString(),
        administeredBy: user.email || 'Unknown User',
        status: adminStatus,
        notes: adminNotes
      };

      const docRef = await addDoc(collection(db, 'mar_records'), {
        ...record,
        createdAt: serverTimestamp()
      });

      await logAuditEvent(user.uid, user.email || 'unknown', 'create', 'mar_records', `Logged MAR record ${docRef.id} for resident ${selectedResident.id}`);

      // Reset form
      setSelectedOrder(null);
      setAdminStatus('Given');
      setAdminNotes('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'mar_records');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading MAR...</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-slate-800">Medication Administration Record (MAR)</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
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

        <div className="md:col-span-3 flex flex-col gap-6 h-[calc(100vh-200px)] overflow-y-auto">
          {selectedResident && (
            <>
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                <div className="bg-slate-50 p-4 border-b border-slate-200 flex justify-between items-center">
                  <h3 className="font-bold text-slate-800 text-lg">Active Medications for {selectedResident.lastName}, {selectedResident.firstName}</h3>
                  <div className="text-sm text-slate-500">
                    <span className="font-bold text-red-600">Allergies: </span>
                    {selectedResident.allergies?.length ? selectedResident.allergies.join(', ') : 'NKA'}
                  </div>
                </div>
                <div className="p-0">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider border-b border-slate-200">
                        <th className="p-3 font-bold">Medication</th>
                        <th className="p-3 font-bold">Dose/Route</th>
                        <th className="p-3 font-bold">Frequency</th>
                        <th className="p-3 font-bold">Last Given</th>
                        <th className="p-3 font-bold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {orders.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="p-4 text-center text-slate-500">No active medication orders found.</td>
                        </tr>
                      ) : (
                        orders.map(order => {
                          const lastRecord = marRecords.find(r => r.orderId === order.id);
                          return (
                            <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                              <td className="p-3">
                                <div className="font-bold text-slate-800">{order.medication}</div>
                                {order.diagnosis && <div className="text-xs text-slate-500">Indication: {order.diagnosis}</div>}
                              </td>
                              <td className="p-3 text-sm text-slate-600">
                                {order.dose} {order.route}
                              </td>
                              <td className="p-3 text-sm text-slate-600">{order.frequency}</td>
                              <td className="p-3 text-sm">
                                {lastRecord ? (
                                  <div>
                                    <span className={`font-bold ${lastRecord.status === 'Given' ? 'text-emerald-600' : 'text-red-600'}`}>
                                      {lastRecord.status}
                                    </span>
                                    <div className="text-xs text-slate-500">{new Date(lastRecord.administeredAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                                  </div>
                                ) : (
                                  <span className="text-slate-400">Not given today</span>
                                )}
                              </td>
                              <td className="p-3 text-right">
                                <button
                                  onClick={() => setSelectedOrder(order)}
                                  className="bg-sky-100 hover:bg-sky-200 text-sky-700 font-bold py-1 px-3 rounded text-sm transition-colors"
                                >
                                  Administer
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {selectedOrder && (
                <div className="bg-sky-50 border border-sky-200 rounded-xl shadow-sm overflow-hidden">
                  <div className="bg-sky-100 p-3 border-b border-sky-200 flex justify-between items-center">
                    <h3 className="font-bold text-sky-800">Administer: {selectedOrder.medication}</h3>
                    <button onClick={() => setSelectedOrder(null)} className="text-sky-600 hover:text-sky-800 font-bold text-sm">Cancel</button>
                  </div>
                  <form onSubmit={handleAdminister} className="p-4 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Status</label>
                        <select 
                          value={adminStatus} 
                          onChange={e => setAdminStatus(e.target.value as any)} 
                          className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                        >
                          <option value="Given">Given</option>
                          <option value="Refused">Refused</option>
                          <option value="Held">Held</option>
                          <option value="Missed">Missed</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Time</label>
                        <input 
                          type="text" 
                          value={new Date().toLocaleTimeString()} 
                          disabled 
                          className="w-full border border-slate-200 bg-slate-100 rounded-lg p-2 text-sm text-slate-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Notes (Required if not Given)</label>
                      <input 
                        type="text" 
                        value={adminNotes} 
                        onChange={e => setAdminNotes(e.target.value)} 
                        required={adminStatus !== 'Given'}
                        className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                        placeholder="Reason for refusal, hold, etc."
                      />
                    </div>
                    <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 px-4 rounded-lg transition-colors w-full">
                      Sign & Save
                    </button>
                  </form>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex-1 flex flex-col">
                <div className="bg-slate-50 p-4 border-b border-slate-200">
                  <h3 className="font-bold text-slate-800 text-lg">Today's Administration History</h3>
                </div>
                <div className="p-4 overflow-y-auto space-y-3">
                  {marRecords.length === 0 ? (
                    <div className="text-center text-slate-500 p-4">No medications administered today.</div>
                  ) : (
                    marRecords.map(record => {
                      const order = orders.find(o => o.id === record.orderId);
                      return (
                        <div key={record.id} className="border border-slate-100 bg-slate-50 rounded-lg p-3 text-sm flex justify-between items-center">
                          <div>
                            <div className="font-bold text-slate-800">{order?.medication || 'Unknown Medication'}</div>
                            <div className="text-xs text-slate-500">
                              {new Date(record.administeredAt).toLocaleTimeString()} by {record.administeredBy}
                            </div>
                            {record.notes && <div className="text-xs text-slate-600 italic mt-1">Note: {record.notes}</div>}
                          </div>
                          <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${
                            record.status === 'Given' ? 'bg-emerald-100 text-emerald-800' : 
                            record.status === 'Refused' ? 'bg-red-100 text-red-800' : 
                            'bg-amber-100 text-amber-800'
                          }`}>
                            {record.status}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </>
          )}
          
          {!selectedResident && (
            <div className="flex items-center justify-center h-full text-slate-500 bg-white border border-slate-200 rounded-xl">
              Select a resident to view and manage MAR.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
