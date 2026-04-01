import { useState } from 'react';
import { db, collection, doc, setDoc } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-utils';

const MOCK_TRANSFERS = [
  {
    id: 'transfer-123',
    hospital: 'Mercy General Hospital',
    patient: {
      firstName: 'John',
      lastName: 'Doe',
      dob: '1945-05-12',
      diagnoses: ['CHF', 'Type 2 Diabetes', 'Hypertension'],
      allergies: ['Penicillin'],
      codeStatus: 'Full Code',
      diet: 'Cardiac, Carb-controlled'
    },
    orders: [
      { type: 'medication', name: 'Furosemide', dose: '40mg', route: 'PO', frequency: 'Daily', isControlled: false },
      { type: 'medication', name: 'Metformin', dose: '500mg', route: 'PO', frequency: 'BID', isControlled: false },
      { type: 'diet', name: 'Cardiac Diet', instructions: 'Low sodium, fluid restriction 2L/day' }
    ]
  },
  {
    id: 'transfer-456',
    hospital: 'St. Jude Medical Center',
    patient: {
      firstName: 'Alice',
      lastName: 'Smith',
      dob: '1938-11-22',
      diagnoses: ['Post-Op Hip Replacement', 'Osteoporosis'],
      allergies: ['Sulfa'],
      codeStatus: 'DNR',
      diet: 'Regular'
    },
    orders: [
      { type: 'medication', name: 'Oxycodone', dose: '5mg', route: 'PO', frequency: 'Q6H PRN', isControlled: true },
      { type: 'pt', name: 'Physical Therapy', instructions: 'Evaluate and treat, weight bearing as tolerated' }
    ]
  }
];

export default function HospitalTransfers({ facilityId, onAdmitted }: { facilityId: string, onAdmitted: () => void }) {
  const [transfers, setTransfers] = useState(MOCK_TRANSFERS);
  const [processing, setProcessing] = useState<string | null>(null);

  const admitPatient = async (transfer: typeof MOCK_TRANSFERS[0]) => {
    setProcessing(transfer.id);
    try {
      // 1. Create Resident
      const residentRef = doc(collection(db, 'residents'));
      const residentData = {
        facilityId,
        firstName: transfer.patient.firstName,
        lastName: transfer.patient.lastName,
        dob: transfer.patient.dob,
        room: 'TBD', // Needs to be assigned
        status: 'active',
        codeStatus: transfer.patient.codeStatus,
        allergies: transfer.patient.allergies,
        diagnoses: transfer.patient.diagnoses,
        diet: transfer.patient.diet,
        createdAt: new Date().toISOString()
      };
      await setDoc(residentRef, residentData);

      // 2. Create Orders
      for (const order of transfer.orders) {
        const orderRef = doc(collection(db, 'orders'));
        await setDoc(orderRef, {
          residentId: residentRef.id,
          facilityId,
          type: order.type,
          name: order.name,
          dose: order.dose || '',
          route: order.route || '',
          frequency: order.frequency || '',
          instructions: order.instructions || '',
          isControlled: order.isControlled || false,
          status: 'active',
          orderedBy: `Dr. Transfer (${transfer.hospital})`,
          orderedAt: new Date().toISOString()
        });
      }

      setTransfers(transfers.filter(t => t.id !== transfer.id));
      onAdmitted();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'residents/orders');
    } finally {
      setProcessing(null);
    }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-slate-800">Incoming Hospital Transfers (HIE/HL7)</h2>
      {transfers.length === 0 ? (
        <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center text-slate-500">
          No pending transfers from connected hospitals.
        </div>
      ) : (
        transfers.map(t => (
          <div key={t.id} className="bg-white border border-sky-200 rounded-xl p-5 shadow-sm">
            <div className="flex justify-between items-start mb-4">
              <div>
                <div className="text-xs font-bold text-sky-600 uppercase tracking-wider mb-1">Incoming Transfer • {t.hospital}</div>
                <h3 className="text-xl font-black text-slate-900">{t.patient.lastName}, {t.patient.firstName}</h3>
                <div className="text-sm text-slate-600 mt-1">DOB: {t.patient.dob} • {t.patient.codeStatus}</div>
              </div>
              <button
                onClick={() => admitPatient(t)}
                disabled={processing === t.id}
                className="bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-2 rounded-lg font-bold shadow-sm disabled:opacity-50"
              >
                {processing === t.id ? 'Admitting...' : 'Admit & Import Orders'}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="bg-slate-50 p-3 rounded-lg">
                <div className="font-bold text-slate-700 mb-1">Diagnoses</div>
                <ul className="list-disc list-inside text-slate-600 ml-2">
                  {t.patient.diagnoses.map(d => <li key={d}>{d}</li>)}
                </ul>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg">
                <div className="font-bold text-slate-700 mb-1">Imported Orders ({t.orders.length})</div>
                <ul className="list-disc list-inside text-slate-600 ml-2">
                  {t.orders.map((o, i) => <li key={i}>{o.name} {o.dose} {o.frequency}</li>)}
                </ul>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
