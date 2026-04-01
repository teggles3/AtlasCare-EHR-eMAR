import React, { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot, doc, setDoc } from '../firebase';
import { handleFirestoreError, OperationType, logAuditEvent } from '../lib/firestore-utils';
import { Resident, Order } from '../types';

export default function EPrescribing({ facilityId, user }: { facilityId: string, user: any }) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [selectedResident, setSelectedResident] = useState<Resident | null>(null);
  const [medication, setMedication] = useState('');
  const [dose, setDose] = useState('');
  const [route, setRoute] = useState('PO');
  const [frequency, setFrequency] = useState('BID');
  const [pharmacy, setPharmacy] = useState('CVS Pharmacy #1234');
  const [isControlled, setIsControlled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!facilityId) return;
    const q = query(collection(db, 'residents'), where('facilityId', '==', facilityId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const resData: Resident[] = [];
      snapshot.forEach(doc => {
        const data = doc.data() as Resident;
        if (data.status === 'active') {
          resData.push({ id: doc.id, ...data });
        }
      });
      setResidents(resData);
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'residents'));
    return () => unsubscribe();
  }, [facilityId]);

  const submitPrescription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResident || !medication) return;

    // Simulate EPCS (Electronic Prescribing of Controlled Substances) Two-Factor Auth
    if (isControlled) {
      const pin = prompt('EPCS Requirement: Enter your 4-digit prescribing PIN to authorize this controlled substance:');
      if (!pin || pin.length !== 4) {
        alert('EPCS Authorization Failed. Prescription not sent.');
        return;
      }
    }

    try {
      const orderRef = doc(collection(db, 'orders'));
      const newOrder: any = {
        residentId: selectedResident.id,
        facilityId,
        type: 'medication',
        name: medication,
        dose,
        route,
        frequency,
        isControlled,
        status: 'active',
        orderedBy: user.displayName || user.email,
        orderedAt: new Date().toISOString(),
        instructions: `Sent to ${pharmacy} via eRx.`,
      };

      await setDoc(orderRef, newOrder);
      await logAuditEvent('create', 'orders', orderRef.id, facilityId);
      
      setSuccessMsg(`Prescription for ${medication} successfully transmitted to ${pharmacy}.`);
      setTimeout(() => setSuccessMsg(''), 5000);
      
      // Reset form
      setMedication('');
      setDose('');
      setIsControlled(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'orders');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading eRx System...</div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800">e-Prescribing (eRx)</h2>
        <div className="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full font-bold text-sm flex items-center gap-2">
          <span>🔒</span> EPCS Certified
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden h-[calc(100vh-200px)] flex flex-col">
          <div className="bg-slate-50 p-4 border-b border-slate-200 font-bold text-slate-700">Select Patient</div>
          <div className="overflow-y-auto flex-1 p-2 space-y-2">
            {residents.map(r => (
              <button
                key={r.id}
                onClick={() => setSelectedResident(r)}
                className={`w-full text-left p-3 rounded-lg transition-colors ${selectedResident?.id === r.id ? 'bg-sky-100 border-sky-300' : 'hover:bg-slate-50 border-transparent'} border`}
              >
                <div className="font-bold text-slate-900">{r.lastName}, {r.firstName}</div>
                <div className="text-sm text-slate-500">DOB: {r.dob}</div>
                {r.allergies && r.allergies.length > 0 && (
                  <div className="text-xs text-red-600 font-bold mt-1">Allergies: {r.allergies.join(', ')}</div>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="md:col-span-2 flex flex-col gap-6 h-[calc(100vh-200px)] overflow-y-auto">
          {selectedResident ? (
            <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
              <div className="bg-slate-50 p-4 border-b border-slate-200">
                <h3 className="font-bold text-slate-800 text-lg">New Prescription for {selectedResident.lastName}, {selectedResident.firstName}</h3>
              </div>
              
              {successMsg && (
                <div className="m-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-sm font-bold flex items-center gap-2">
                  <span>✅</span> {successMsg}
                </div>
              )}

              <form onSubmit={submitPrescription} className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-bold text-slate-700 mb-1">Medication Name</label>
                    <input type="text" value={medication} onChange={e => setMedication(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" placeholder="e.g., Lisinopril" required />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Dose</label>
                    <input type="text" value={dose} onChange={e => setDose(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" placeholder="e.g., 10mg" required />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Route</label>
                    <select value={route} onChange={e => setRoute(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                      <option value="PO">PO (Oral)</option>
                      <option value="IV">IV (Intravenous)</option>
                      <option value="IM">IM (Intramuscular)</option>
                      <option value="SubQ">SubQ (Subcutaneous)</option>
                      <option value="Topical">Topical</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Frequency</label>
                    <select value={frequency} onChange={e => setFrequency(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                      <option value="QD">QD (Daily)</option>
                      <option value="BID">BID (Twice Daily)</option>
                      <option value="TID">TID (Three Times Daily)</option>
                      <option value="QID">QID (Four Times Daily)</option>
                      <option value="PRN">PRN (As Needed)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Destination Pharmacy</label>
                    <select value={pharmacy} onChange={e => setPharmacy(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                      <option value="CVS Pharmacy #1234">CVS Pharmacy #1234</option>
                      <option value="Walgreens #5678">Walgreens #5678</option>
                      <option value="Omnicare Long Term Care">Omnicare Long Term Care</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-4 p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <input type="checkbox" id="controlled" checked={isControlled} onChange={e => setIsControlled(e.target.checked)} className="w-4 h-4 text-sky-600 rounded" />
                  <label htmlFor="controlled" className="text-sm font-bold text-slate-700">This is a Controlled Substance (Requires EPCS 2FA)</label>
                </div>

                <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 px-4 rounded-lg transition-colors w-full mt-4 flex justify-center items-center gap-2">
                  <span>Transmit to Pharmacy</span>
                  <span className="text-xl">📡</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full text-slate-500 bg-white border border-slate-200 rounded-xl">
              Select a patient to prescribe medication.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
