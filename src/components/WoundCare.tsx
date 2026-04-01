import React, { useState, useEffect } from 'react';
import { collection, query, where, onSnapshot, addDoc, serverTimestamp, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { Resident } from '../types';
import { handleFirestoreError, OperationType, logAuditEvent } from '../lib/firestore-utils';

interface WoundCareProps {
  facilityId: string;
  user: any;
}

interface Wound {
  id?: string;
  residentId: string;
  facilityId: string;
  location: string;
  type: string; // e.g., Pressure Ulcer, Surgical, Skin Tear
  stage?: string; // e.g., Stage 1, Stage 2, Unstageable
  acquired: 'In-House' | 'Prior to Admission';
  identifiedAt: string;
  status: 'Active' | 'Healed' | 'Deteriorating';
  createdAt: any;
  createdBy: string;
}

interface WoundAssessment {
  id?: string;
  woundId: string;
  residentId: string;
  facilityId: string;
  date: string;
  length: number;
  width: number;
  depth: number;
  exudate: 'None' | 'Scant' | 'Moderate' | 'Heavy';
  tissueType: 'Epithelial' | 'Granulation' | 'Slough' | 'Eschar';
  notes: string;
  assessedBy: string;
  createdAt: any;
}

export default function WoundCare({ facilityId, user }: WoundCareProps) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [selectedResident, setSelectedResident] = useState<Resident | null>(null);
  const [wounds, setWounds] = useState<Wound[]>([]);
  const [assessments, setAssessments] = useState<WoundAssessment[]>([]);
  const [loading, setLoading] = useState(true);

  // New Wound Form
  const [showNewWound, setShowNewWound] = useState(false);
  const [newLocation, setNewLocation] = useState('');
  const [newType, setNewType] = useState('Pressure Ulcer');
  const [newStage, setNewStage] = useState('Stage 1');
  const [newAcquired, setNewAcquired] = useState<'In-House' | 'Prior to Admission'>('In-House');

  // New Assessment Form
  const [selectedWound, setSelectedWound] = useState<Wound | null>(null);
  const [assLength, setAssLength] = useState('');
  const [assWidth, setAssWidth] = useState('');
  const [assDepth, setAssDepth] = useState('');
  const [assExudate, setAssExudate] = useState<'None' | 'Scant' | 'Moderate' | 'Heavy'>('None');
  const [assTissue, setAssTissue] = useState<'Epithelial' | 'Granulation' | 'Slough' | 'Eschar'>('Granulation');
  const [assNotes, setAssNotes] = useState('');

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
      setWounds([]);
      setAssessments([]);
      return;
    }

    const woundsQuery = query(
      collection(db, 'wounds'),
      where('residentId', '==', selectedResident.id)
    );

    const unsubscribeWounds = onSnapshot(woundsQuery, (snapshot) => {
      const woundsData: Wound[] = [];
      snapshot.forEach((doc) => woundsData.push({ id: doc.id, ...doc.data() } as Wound));
      // Sort active first, then by date
      woundsData.sort((a, b) => {
        if (a.status === 'Active' && b.status !== 'Active') return -1;
        if (a.status !== 'Active' && b.status === 'Active') return 1;
        return new Date(b.identifiedAt).getTime() - new Date(a.identifiedAt).getTime();
      });
      setWounds(woundsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'wounds');
    });

    const assessmentsQuery = query(
      collection(db, 'wound_assessments'),
      where('residentId', '==', selectedResident.id)
    );

    const unsubscribeAssessments = onSnapshot(assessmentsQuery, (snapshot) => {
      const assessmentsData: WoundAssessment[] = [];
      snapshot.forEach((doc) => assessmentsData.push({ id: doc.id, ...doc.data() } as WoundAssessment));
      assessmentsData.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setAssessments(assessmentsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'wound_assessments');
    });

    logAuditEvent(user.uid, user.email || 'unknown', 'read', 'wounds', `Viewed wounds for resident ${selectedResident.id}`);

    return () => {
      unsubscribeWounds();
      unsubscribeAssessments();
    };
  }, [selectedResident, user]);

  const handleAddWound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResident) return;

    try {
      const wound: Wound = {
        residentId: selectedResident.id!,
        facilityId,
        location: newLocation,
        type: newType,
        stage: newType === 'Pressure Ulcer' ? newStage : undefined,
        acquired: newAcquired,
        identifiedAt: new Date().toISOString(),
        status: 'Active',
        createdAt: serverTimestamp(),
        createdBy: user.email || 'Unknown User'
      };

      const docRef = await addDoc(collection(db, 'wounds'), wound);
      await logAuditEvent(user.uid, user.email || 'unknown', 'create', 'wounds', `Logged new wound ${docRef.id} for resident ${selectedResident.id}`);

      setNewLocation('');
      setNewType('Pressure Ulcer');
      setNewStage('Stage 1');
      setNewAcquired('In-House');
      setShowNewWound(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'wounds');
    }
  };

  const handleAddAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResident || !selectedWound) return;

    try {
      const assessment: WoundAssessment = {
        woundId: selectedWound.id!,
        residentId: selectedResident.id!,
        facilityId,
        date: new Date().toISOString(),
        length: parseFloat(assLength),
        width: parseFloat(assWidth),
        depth: parseFloat(assDepth),
        exudate: assExudate,
        tissueType: assTissue,
        notes: assNotes,
        assessedBy: user.email || 'Unknown User',
        createdAt: serverTimestamp()
      };

      const docRef = await addDoc(collection(db, 'wound_assessments'), assessment);
      await logAuditEvent(user.uid, user.email || 'unknown', 'create', 'wound_assessments', `Logged wound assessment ${docRef.id} for wound ${selectedWound.id}`);

      // Reset form
      setSelectedWound(null);
      setAssLength('');
      setAssWidth('');
      setAssDepth('');
      setAssExudate('None');
      setAssTissue('Granulation');
      setAssNotes('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'wound_assessments');
    }
  };

  const updateWoundStatus = async (woundId: string, newStatus: string) => {
    try {
      await updateDoc(doc(db, 'wounds', woundId), { status: newStatus });
      await logAuditEvent(user.uid, user.email || 'unknown', 'update', 'wounds', `Updated wound ${woundId} status to ${newStatus}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'wounds');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading Wound Care...</div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800">Wound Care Management</h2>
        {selectedResident && (
          <button 
            onClick={() => setShowNewWound(!showNewWound)}
            className="bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-lg font-bold transition-colors"
          >
            {showNewWound ? 'Cancel' : '+ New Wound'}
          </button>
        )}
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden h-[calc(100vh-200px)] flex flex-col">
          <div className="bg-slate-50 p-4 border-b border-slate-200 font-bold text-slate-700">Select Resident</div>
          <div className="overflow-y-auto flex-1 p-2 space-y-2">
            {residents.map(r => (
              <button
                key={r.id}
                onClick={() => {
                  setSelectedResident(r);
                  setShowNewWound(false);
                  setSelectedWound(null);
                }}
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
              {showNewWound && (
                <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                  <div className="bg-slate-50 p-4 border-b border-slate-200">
                    <h3 className="font-bold text-slate-800 text-lg">Log New Wound for {selectedResident.lastName}, {selectedResident.firstName}</h3>
                  </div>
                  <form onSubmit={handleAddWound} className="p-4 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Location</label>
                        <input type="text" value={newLocation} onChange={e => setNewLocation(e.target.value)} required placeholder="e.g., Sacrum, Left Heel" className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Type</label>
                        <select value={newType} onChange={e => setNewType(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                          <option value="Pressure Ulcer">Pressure Ulcer</option>
                          <option value="Surgical">Surgical</option>
                          <option value="Skin Tear">Skin Tear</option>
                          <option value="Diabetic Ulcer">Diabetic Ulcer</option>
                          <option value="Venous Ulcer">Venous Ulcer</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                      {newType === 'Pressure Ulcer' && (
                        <div>
                          <label className="block text-sm font-bold text-slate-700 mb-1">Stage</label>
                          <select value={newStage} onChange={e => setNewStage(e.target.value)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                            <option value="Stage 1">Stage 1</option>
                            <option value="Stage 2">Stage 2</option>
                            <option value="Stage 3">Stage 3</option>
                            <option value="Stage 4">Stage 4</option>
                            <option value="Unstageable">Unstageable</option>
                            <option value="Deep Tissue Injury">Deep Tissue Injury</option>
                          </select>
                        </div>
                      )}
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Acquired</label>
                        <select value={newAcquired} onChange={e => setNewAcquired(e.target.value as any)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                          <option value="In-House">In-House</option>
                          <option value="Prior to Admission">Prior to Admission</option>
                        </select>
                      </div>
                    </div>
                    <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 px-4 rounded-lg transition-colors w-full">
                      Save Wound
                    </button>
                  </form>
                </div>
              )}

              {selectedWound && (
                <div className="bg-sky-50 border border-sky-200 rounded-xl shadow-sm overflow-hidden">
                  <div className="bg-sky-100 p-3 border-b border-sky-200 flex justify-between items-center">
                    <h3 className="font-bold text-sky-800">New Assessment: {selectedWound.location} ({selectedWound.type})</h3>
                    <button onClick={() => setSelectedWound(null)} className="text-sky-600 hover:text-sky-800 font-bold text-sm">Cancel</button>
                  </div>
                  <form onSubmit={handleAddAssessment} className="p-4 space-y-4">
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Length (cm)</label>
                        <input type="number" step="0.1" min="0" value={assLength} onChange={e => setAssLength(e.target.value)} required className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Width (cm)</label>
                        <input type="number" step="0.1" min="0" value={assWidth} onChange={e => setAssWidth(e.target.value)} required className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" />
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Depth (cm)</label>
                        <input type="number" step="0.1" min="0" value={assDepth} onChange={e => setAssDepth(e.target.value)} required className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Exudate</label>
                        <select value={assExudate} onChange={e => setAssExudate(e.target.value as any)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                          <option value="None">None</option>
                          <option value="Scant">Scant</option>
                          <option value="Moderate">Moderate</option>
                          <option value="Heavy">Heavy</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-1">Tissue Type</label>
                        <select value={assTissue} onChange={e => setAssTissue(e.target.value as any)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                          <option value="Epithelial">Epithelial (Pink)</option>
                          <option value="Granulation">Granulation (Red)</option>
                          <option value="Slough">Slough (Yellow)</option>
                          <option value="Eschar">Eschar (Black)</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-1">Clinical Notes</label>
                      <textarea value={assNotes} onChange={e => setAssNotes(e.target.value)} required rows={3} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none" placeholder="Describe wound bed, edges, surrounding skin, odor, etc." />
                    </div>
                    <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 px-4 rounded-lg transition-colors w-full">
                      Save Assessment
                    </button>
                  </form>
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex-1 flex flex-col">
                <div className="bg-slate-50 p-4 border-b border-slate-200">
                  <h3 className="font-bold text-slate-800 text-lg">Wound Log & Assessments</h3>
                </div>
                <div className="p-4 overflow-y-auto space-y-6">
                  {wounds.length === 0 ? (
                    <div className="text-center text-slate-500 p-4">No wounds logged for this resident.</div>
                  ) : (
                    wounds.map(wound => {
                      const woundAssessments = assessments.filter(a => a.woundId === wound.id);
                      return (
                        <div key={wound.id} className={`border rounded-xl overflow-hidden ${wound.status === 'Active' ? 'border-sky-200' : 'border-slate-200 opacity-75'}`}>
                          <div className={`p-4 border-b ${wound.status === 'Active' ? 'bg-sky-50 border-sky-100' : 'bg-slate-50 border-slate-200'}`}>
                            <div className="flex justify-between items-start mb-2">
                              <div>
                                <h4 className="font-bold text-slate-800 text-lg">{wound.location}</h4>
                                <div className="text-sm text-slate-600">
                                  {wound.type} {wound.stage ? `- ${wound.stage}` : ''} | Acquired: {wound.acquired}
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <select 
                                  value={wound.status}
                                  onChange={(e) => updateWoundStatus(wound.id!, e.target.value)}
                                  className={`text-xs font-bold rounded-lg px-2 py-1 outline-none border ${
                                    wound.status === 'Active' ? 'bg-red-100 text-red-800 border-red-200' : 
                                    wound.status === 'Healed' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : 
                                    'bg-amber-100 text-amber-800 border-amber-200'
                                  }`}
                                >
                                  <option value="Active">Active</option>
                                  <option value="Deteriorating">Deteriorating</option>
                                  <option value="Healed">Healed</option>
                                </select>
                                {wound.status !== 'Healed' && (
                                  <button 
                                    onClick={() => setSelectedWound(wound)}
                                    className="bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold py-1 px-3 rounded transition-colors"
                                  >
                                    Assess
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="text-xs text-slate-500">Identified: {new Date(wound.identifiedAt).toLocaleDateString()} by {wound.createdBy}</div>
                          </div>
                          
                          <div className="p-4 bg-white">
                            <h5 className="font-bold text-slate-700 text-sm mb-3">Assessment History</h5>
                            {woundAssessments.length === 0 ? (
                              <div className="text-sm text-slate-500 italic">No assessments recorded yet.</div>
                            ) : (
                              <div className="space-y-3">
                                {woundAssessments.map(assessment => (
                                  <div key={assessment.id} className="border border-slate-100 bg-slate-50 rounded-lg p-3 text-sm">
                                    <div className="flex justify-between items-center mb-2 border-b border-slate-200 pb-2">
                                      <div className="font-bold text-slate-800">{new Date(assessment.date).toLocaleString()}</div>
                                      <div className="text-xs text-slate-500">{assessment.assessedBy}</div>
                                    </div>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-2 text-slate-700">
                                      <div><span className="font-semibold">Size:</span> {assessment.length}x{assessment.width}x{assessment.depth} cm</div>
                                      <div><span className="font-semibold">Exudate:</span> {assessment.exudate}</div>
                                      <div className="md:col-span-2"><span className="font-semibold">Tissue:</span> {assessment.tissueType}</div>
                                    </div>
                                    <div className="text-slate-600 italic mt-2">{assessment.notes}</div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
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
              Select a resident to view and manage Wound Care.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
