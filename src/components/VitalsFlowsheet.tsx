import React, { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot, doc, setDoc } from '../firebase';
import { handleFirestoreError, OperationType, logAuditEvent } from '../lib/firestore-utils';
import { Resident, VitalSign } from '../types';

export default function VitalsFlowsheet({ facilityId, user }: { facilityId: string, user: any }) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [selectedResident, setSelectedResident] = useState<Resident | null>(null);
  const [vitals, setVitals] = useState<VitalSign[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [temperature, setTemperature] = useState('');
  const [bloodPressure, setBloodPressure] = useState('');
  const [heartRate, setHeartRate] = useState('');
  const [respiratoryRate, setRespiratoryRate] = useState('');
  const [oxygenSaturation, setOxygenSaturation] = useState('');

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

  useEffect(() => {
    if (!selectedResident) {
      setVitals([]);
      return;
    }
    const vitalsQ = query(collection(db, 'vitals'), where('residentId', '==', selectedResident.id));
    const unsubVitals = onSnapshot(vitalsQ, (snapshot) => {
      const vData: VitalSign[] = [];
      snapshot.forEach(doc => vData.push({ id: doc.id, ...doc.data() } as VitalSign));
      setVitals(vData.sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'vitals'));

    return () => unsubVitals();
  }, [selectedResident]);

  const submitVitals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResident) return;

    try {
      const logRef = doc(collection(db, 'vitals'));
      const newVital: any = {
        residentId: selectedResident.id,
        facilityId,
        recordedAt: new Date().toISOString(),
        recordedBy: user.displayName || user.email,
      };

      if (temperature) newVital.temperature = parseFloat(temperature);
      if (bloodPressure) newVital.bloodPressure = bloodPressure;
      if (heartRate) newVital.heartRate = parseInt(heartRate, 10);
      if (respiratoryRate) newVital.respiratoryRate = parseInt(respiratoryRate, 10);
      if (oxygenSaturation) newVital.oxygenSaturation = parseInt(oxygenSaturation, 10);

      await setDoc(logRef, newVital);
      await logAuditEvent('create', 'vitals', logRef.id, facilityId);
      
      // Reset form
      setTemperature('');
      setBloodPressure('');
      setHeartRate('');
      setRespiratoryRate('');
      setOxygenSaturation('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'vitals');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading Vitals...</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-slate-800">Vitals Flowsheet</h2>
      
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

        <div className="md:col-span-2 flex flex-col gap-6 h-[calc(100vh-200px)] overflow-y-auto">
          {selectedResident ? (
            <>
              <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                <div className="bg-slate-50 p-4 border-b border-slate-200">
                  <h3 className="font-bold text-slate-800 text-lg">Log Vitals for {selectedResident.lastName}, {selectedResident.firstName}</h3>
                </div>
                <form onSubmit={submitVitals} className="p-4 space-y-4">
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Temp (°F)</label>
                      <input type="number" step="0.1" value={temperature} onChange={e => setTemperature(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" placeholder="98.6" />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">BP (mmHg)</label>
                      <input type="text" value={bloodPressure} onChange={e => setBloodPressure(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" placeholder="120/80" />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">HR (bpm)</label>
                      <input type="number" value={heartRate} onChange={e => setHeartRate(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" placeholder="72" />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">RR (breaths/min)</label>
                      <input type="number" value={respiratoryRate} onChange={e => setRespiratoryRate(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" placeholder="16" />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">SpO2 (%)</label>
                      <input type="number" value={oxygenSaturation} onChange={e => setOxygenSaturation(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" placeholder="98" />
                    </div>
                  </div>
                  <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 px-4 rounded-lg transition-colors w-full">
                    Save Vitals
                  </button>
                </form>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex-1 flex flex-col">
                <div className="bg-slate-50 p-4 border-b border-slate-200">
                  <h3 className="font-bold text-slate-800 text-lg">Vitals History</h3>
                </div>
                <div className="p-4 overflow-y-auto space-y-3">
                  {vitals.length === 0 ? (
                    <div className="text-center text-slate-500 p-4">No vitals recorded yet.</div>
                  ) : (
                    vitals.map(v => (
                      <div key={v.id} className="border border-slate-100 bg-slate-50 rounded-lg p-3 text-sm">
                        <div className="flex justify-between items-start mb-2">
                          <div className="font-bold text-slate-800">{new Date(v.recordedAt).toLocaleString()}</div>
                          <div className="text-xs text-slate-500">Recorded by: {v.recordedBy}</div>
                        </div>
                        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 text-slate-600">
                          {v.temperature && <div><span className="font-semibold text-slate-700">Temp:</span> {v.temperature}°F</div>}
                          {v.bloodPressure && <div><span className="font-semibold text-slate-700">BP:</span> {v.bloodPressure}</div>}
                          {v.heartRate && <div><span className="font-semibold text-slate-700">HR:</span> {v.heartRate}</div>}
                          {v.respiratoryRate && <div><span className="font-semibold text-slate-700">RR:</span> {v.respiratoryRate}</div>}
                          {v.oxygenSaturation && <div><span className="font-semibold text-slate-700">SpO2:</span> {v.oxygenSaturation}%</div>}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-full text-slate-500 bg-white border border-slate-200 rounded-xl">
              Select a resident to manage Vitals.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
