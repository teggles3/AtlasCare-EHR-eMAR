import React, { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot, doc, setDoc } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-utils';
import { Resident, ADLLog, CarePlan } from '../types';

export default function CarePlans({ facilityId, user }: { facilityId: string, user: any }) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [selectedResident, setSelectedResident] = useState<Resident | null>(null);
  const [adlLogs, setAdlLogs] = useState<ADLLog[]>([]);
  const [carePlans, setCarePlans] = useState<CarePlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'adls' | 'plans'>('plans');

  // ADL Form state
  const [bathing, setBathing] = useState<'Independent' | 'Assist' | 'Dependent'>('Independent');
  const [eating, setEating] = useState<'Independent' | 'Assist' | 'Dependent'>('Independent');
  const [mobility, setMobility] = useState<'Independent' | 'Assist' | 'Dependent'>('Independent');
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

  useEffect(() => {
    if (!selectedResident) {
      setAdlLogs([]);
      return;
    }
    const adlQ = query(collection(db, 'adls'), where('residentId', '==', selectedResident.id));
    const unsubAdl = onSnapshot(adlQ, (snapshot) => {
      const adlData: ADLLog[] = [];
      snapshot.forEach(doc => adlData.push({ id: doc.id, ...doc.data() } as ADLLog));
      // Sort newest first
      setAdlLogs(adlData.sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime()));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'adls'));

    const cpQ = query(collection(db, 'care_plans'), where('residentId', '==', selectedResident.id));
    const unsubCp = onSnapshot(cpQ, (snapshot) => {
      const cpData: CarePlan[] = [];
      snapshot.forEach(doc => cpData.push({ id: doc.id, ...doc.data() } as CarePlan));
      setCarePlans(cpData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'care_plans'));

    return () => {
      unsubAdl();
      unsubCp();
    };
  }, [selectedResident]);

  const submitADL = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResident) return;

    try {
      const logRef = doc(collection(db, 'adls'));
      await setDoc(logRef, {
        residentId: selectedResident.id,
        facilityId,
        loggedAt: new Date().toISOString(),
        loggedBy: user.displayName || user.email,
        bathing,
        eating,
        mobility,
        notes
      });
      // Reset form
      setBathing('Independent');
      setEating('Independent');
      setMobility('Independent');
      setNotes('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'adls');
    }
  };

  const submitCarePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResident || !problem || !goal || interventions.length === 0 || !targetDate) return;

    try {
      const cpRef = doc(collection(db, 'care_plans'));
      await setDoc(cpRef, {
        residentId: selectedResident.id,
        facilityId,
        problem,
        goal,
        interventions,
        status: 'active',
        createdAt: new Date().toISOString(),
        createdBy: user.displayName || user.email,
        targetDate
      });
      
      setProblem('');
      setGoal('');
      setInterventions([]);
      setTargetDate('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'care_plans');
    }
  };

  const addIntervention = () => {
    if (intervention.trim()) {
      setInterventions([...interventions, intervention.trim()]);
      setIntervention('');
    }
  };

  const removeIntervention = (index: number) => {
    setInterventions(interventions.filter((_, i) => i !== index));
  };

  const resolveCarePlan = async (planId: string) => {
    try {
      await setDoc(doc(db, 'care_plans', planId), { status: 'resolved' }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'care_plans');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading Care Plans...</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-slate-800">Care Plans & ADL Flowsheets</h2>
      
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
          {selectedResident && (
            <>
              <div className="flex gap-2 border-b border-slate-200 pb-2">
                <button
                  onClick={() => setActiveTab('plans')}
                  className={`px-4 py-2 font-bold rounded-t-lg ${activeTab === 'plans' ? 'bg-sky-100 text-sky-800 border-b-2 border-sky-600' : 'text-slate-500 hover:bg-slate-50'}`}
                >
                  Care Plans
                </button>
                <button
                  onClick={() => setActiveTab('adls')}
                  className={`px-4 py-2 font-bold rounded-t-lg ${activeTab === 'adls' ? 'bg-sky-100 text-sky-800 border-b-2 border-sky-600' : 'text-slate-500 hover:bg-slate-50'}`}
                >
                  ADL Flowsheet
                </button>
              </div>

              {activeTab === 'plans' && (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                    <div className="bg-slate-50 p-4 border-b border-slate-200">
                      <h3 className="font-bold text-slate-800 text-lg">New Care Plan for {selectedResident.lastName}, {selectedResident.firstName}</h3>
                    </div>
                    <form onSubmit={submitCarePlan} className="p-4 space-y-4">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Problem / Need</label>
                        <input type="text" value={problem} onChange={e => setProblem(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" required placeholder="e.g., Risk for falls related to unsteady gait" />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Goal</label>
                        <input type="text" value={goal} onChange={e => setGoal(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" required placeholder="e.g., Resident will remain free from falls through next review" />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Target Date</label>
                        <input type="date" value={targetDate} onChange={e => setTargetDate(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" required />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Interventions</label>
                        <div className="flex gap-2 mb-2">
                          <input type="text" value={intervention} onChange={e => setIntervention(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addIntervention())} className="flex-1 border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" placeholder="Add an intervention..." />
                          <button type="button" onClick={addIntervention} className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-2 px-4 rounded-lg transition-colors">Add</button>
                        </div>
                        <ul className="space-y-1">
                          {interventions.map((inv, idx) => (
                            <li key={idx} className="flex justify-between items-center bg-slate-50 p-2 rounded border border-slate-200 text-sm">
                              <span>{inv}</span>
                              <button type="button" onClick={() => removeIntervention(idx)} className="text-red-500 hover:text-red-700 font-bold text-xs">Remove</button>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 px-4 rounded-lg transition-colors w-full" disabled={interventions.length === 0}>
                        Save Care Plan
                      </button>
                    </form>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex-1 flex flex-col">
                    <div className="bg-slate-50 p-4 border-b border-slate-200">
                      <h3 className="font-bold text-slate-800 text-lg">Active Care Plans</h3>
                    </div>
                    <div className="p-4 overflow-y-auto space-y-4">
                      {carePlans.length === 0 ? (
                        <div className="text-center text-slate-500 p-4">No care plans found.</div>
                      ) : (
                        carePlans.map(plan => (
                          <div key={plan.id} className={`border rounded-lg p-4 ${plan.status === 'resolved' ? 'bg-slate-50 border-slate-200 opacity-75' : 'bg-white border-sky-200 shadow-sm'}`}>
                            <div className="flex justify-between items-start mb-2">
                              <h4 className="font-bold text-slate-800 text-lg">{plan.problem}</h4>
                              <div className="flex items-center gap-2">
                                <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${plan.status === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                                  {plan.status}
                                </span>
                                {plan.status === 'active' && (
                                  <button onClick={() => resolveCarePlan(plan.id!)} className="text-xs bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold py-1 px-2 rounded transition-colors">
                                    Resolve
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="mb-3">
                              <span className="font-bold text-slate-700 text-sm">Goal: </span>
                              <span className="text-slate-600 text-sm">{plan.goal}</span>
                            </div>
                            <div>
                              <span className="font-bold text-slate-700 text-sm block mb-1">Interventions:</span>
                              <ul className="list-disc pl-5 space-y-1 text-sm text-slate-600">
                                {plan.interventions.map((inv, idx) => (
                                  <li key={idx}>{inv}</li>
                                ))}
                              </ul>
                            </div>
                            <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between text-xs text-slate-500">
                              <span>Created: {new Date(plan.createdAt).toLocaleDateString()} by {plan.createdBy}</span>
                              <span className="font-bold text-sky-700">Target Date: {new Date(plan.targetDate).toLocaleDateString()}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'adls' && (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                    <div className="bg-slate-50 p-4 border-b border-slate-200">
                      <h3 className="font-bold text-slate-800 text-lg">Log ADLs for {selectedResident.lastName}, {selectedResident.firstName}</h3>
                    </div>
                <form onSubmit={submitADL} className="p-4 space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Bathing</label>
                      <select value={bathing} onChange={e => setBathing(e.target.value as any)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                        <option value="Independent">Independent</option>
                        <option value="Assist">Assist</option>
                        <option value="Dependent">Dependent</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Eating</label>
                      <select value={eating} onChange={e => setEating(e.target.value as any)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                        <option value="Independent">Independent</option>
                        <option value="Assist">Assist</option>
                        <option value="Dependent">Dependent</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Mobility</label>
                      <select value={mobility} onChange={e => setMobility(e.target.value as any)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                        <option value="Independent">Independent</option>
                        <option value="Assist">Assist</option>
                        <option value="Dependent">Dependent</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Notes (Optional)</label>
                    <textarea 
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                      rows={2}
                      placeholder="Any specific observations..."
                    />
                  </div>
                  <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 px-4 rounded-lg transition-colors w-full">
                    Save ADL Log
                  </button>
                </form>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex-1 flex flex-col">
                <div className="bg-slate-50 p-4 border-b border-slate-200">
                  <h3 className="font-bold text-slate-800 text-lg">Recent ADL History</h3>
                </div>
                <div className="p-4 overflow-y-auto space-y-3">
                  {adlLogs.length === 0 ? (
                    <div className="text-center text-slate-500 p-4">No ADLs logged yet.</div>
                  ) : (
                    adlLogs.map(log => (
                      <div key={log.id} className="border border-slate-100 bg-slate-50 rounded-lg p-3 text-sm">
                        <div className="flex justify-between items-start mb-2">
                          <div className="font-bold text-slate-800">{new Date(log.loggedAt).toLocaleString()}</div>
                          <div className="text-xs text-slate-500">Logged by: {log.loggedBy}</div>
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-slate-600 mb-2">
                          <div><span className="font-semibold">Bathing:</span> {log.bathing}</div>
                          <div><span className="font-semibold">Eating:</span> {log.eating}</div>
                          <div><span className="font-semibold">Mobility:</span> {log.mobility}</div>
                        </div>
                        {log.notes && <div className="text-slate-500 italic mt-1 border-t border-slate-200 pt-1">{log.notes}</div>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          )}
            </>
          )}
          
          {!selectedResident && (
            <div className="flex items-center justify-center h-full text-slate-500 bg-white border border-slate-200 rounded-xl">
              Select a resident to manage Care Plans & ADLs.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
