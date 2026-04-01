import React, { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot, doc, setDoc } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-utils';
import { Resident, Order } from '../types';

export default function PhysicianOrderEntry({ facilityId }: { facilityId: string }) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [residentId, setResidentId] = useState('');
  const [type, setType] = useState<'Medication' | 'Diet' | 'Activity' | 'Treatment'>('Medication');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState('');
  const [route, setRoute] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');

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

  const submitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!residentId || !description || !startDate) return;

    try {
      const orderRef = doc(collection(db, 'orders'));
      const newOrder: any = {
        residentId,
        facilityId,
        type,
        description,
        startDate,
        status: 'active',
        createdAt: new Date().toISOString()
      };

      if (endDate) newOrder.endDate = endDate;
      if (notes) newOrder.notes = notes;
      
      if (type === 'Medication') {
        newOrder.frequency = frequency;
        newOrder.route = route;
      }

      await setDoc(orderRef, newOrder);
      
      // Reset form
      setDescription('');
      setFrequency('');
      setRoute('');
      setStartDate('');
      setEndDate('');
      setNotes('');
      alert('Order successfully entered.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'orders');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading CPOE...</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-slate-800">Computerized Physician Order Entry (CPOE)</h2>
      
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden max-w-3xl">
        <div className="bg-slate-50 p-4 border-b border-slate-200 font-bold text-slate-700">New Order</div>
        <form onSubmit={submitOrder} className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Resident</label>
              <select value={residentId} onChange={e => setResidentId(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" required>
                <option value="">Select Resident...</option>
                {residents.map(r => (
                  <option key={r.id} value={r.id}>{r.lastName}, {r.firstName} (Room {r.room})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Order Type</label>
              <select value={type} onChange={e => setType(e.target.value as any)} className="w-full border border-slate-300 rounded-lg p-2 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                <option value="Medication">Medication</option>
                <option value="Diet">Diet</option>
                <option value="Activity">Activity</option>
                <option value="Treatment">Treatment</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Order Description</label>
            <input 
              type="text" 
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
              placeholder={type === 'Medication' ? "e.g., Lisinopril 10mg" : "Enter order details..."}
              required
            />
          </div>

          {type === 'Medication' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 p-4 rounded-lg border border-slate-200">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Frequency</label>
                <input 
                  type="text" 
                  value={frequency}
                  onChange={e => setFrequency(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                  placeholder="e.g., BID, Daily, PRN"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">Route</label>
                <input 
                  type="text" 
                  value={route}
                  onChange={e => setRoute(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                  placeholder="e.g., PO, IV, Topical"
                  required
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">Start Date</label>
              <input 
                type="date" 
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="w-full border border-slate-300 rounded-lg p-2 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1">End Date (Optional)</label>
              <input 
                type="date" 
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="w-full border border-slate-300 rounded-lg p-2 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-1">Additional Notes</label>
            <textarea 
              value={notes}
              onChange={e => setNotes(e.target.value)}
              className="w-full border border-slate-300 rounded-lg p-2 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
              rows={3}
              placeholder="Any special instructions..."
            />
          </div>

          <div className="pt-4 border-t border-slate-200 flex justify-end">
            <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 px-6 rounded-lg transition-colors">
              Sign & Submit Order
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
