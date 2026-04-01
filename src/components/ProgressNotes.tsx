import React, { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot, doc, setDoc } from '../firebase';
import { handleFirestoreError, OperationType, logAuditEvent } from '../lib/firestore-utils';
import { Resident, ProgressNote } from '../types';

export default function ProgressNotes({ facilityId, user }: { facilityId: string, user: any }) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [selectedResident, setSelectedResident] = useState<Resident | null>(null);
  const [notes, setNotes] = useState<ProgressNote[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [type, setType] = useState<'Nursing' | 'Physician' | 'Social Work' | 'Dietary' | 'Therapy'>('Nursing');
  const [noteContent, setNoteContent] = useState('');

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
      setNotes([]);
      return;
    }
    const notesQ = query(collection(db, 'progress_notes'), where('residentId', '==', selectedResident.id));
    const unsubNotes = onSnapshot(notesQ, (snapshot) => {
      const nData: ProgressNote[] = [];
      snapshot.forEach(doc => nData.push({ id: doc.id, ...doc.data() } as ProgressNote));
      setNotes(nData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'progress_notes'));

    return () => unsubNotes();
  }, [selectedResident]);

  const submitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedResident || !noteContent.trim()) return;

    try {
      const logRef = doc(collection(db, 'progress_notes'));
      const newNote: any = {
        residentId: selectedResident.id,
        facilityId,
        type,
        note: noteContent,
        createdAt: new Date().toISOString(),
        createdBy: user.displayName || user.email,
      };

      await setDoc(logRef, newNote);
      await logAuditEvent('create', 'progress_notes', logRef.id, facilityId);
      
      // Reset form
      setNoteContent('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'progress_notes');
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading Progress Notes...</div>;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-slate-800">Progress Notes</h2>
      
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
                  <h3 className="font-bold text-slate-800 text-lg">New Note for {selectedResident.lastName}, {selectedResident.firstName}</h3>
                </div>
                <form onSubmit={submitNote} className="p-4 space-y-4">
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Discipline</label>
                    <select value={type} onChange={e => setType(e.target.value as any)} className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none">
                      <option value="Nursing">Nursing</option>
                      <option value="Physician">Physician</option>
                      <option value="Social Work">Social Work</option>
                      <option value="Dietary">Dietary</option>
                      <option value="Therapy">Therapy</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-1">Note Content</label>
                    <textarea 
                      value={noteContent}
                      onChange={e => setNoteContent(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg p-2 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                      rows={5}
                      placeholder="Enter clinical narrative, SOAP note, or general observations..."
                      required
                    />
                  </div>
                  <button type="submit" className="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2 px-4 rounded-lg transition-colors w-full">
                    Sign & Save Note
                  </button>
                </form>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex-1 flex flex-col">
                <div className="bg-slate-50 p-4 border-b border-slate-200">
                  <h3 className="font-bold text-slate-800 text-lg">Note History</h3>
                </div>
                <div className="p-4 overflow-y-auto space-y-4">
                  {notes.length === 0 ? (
                    <div className="text-center text-slate-500 p-4">No progress notes recorded yet.</div>
                  ) : (
                    notes.map(n => (
                      <div key={n.id} className="border border-slate-200 rounded-xl p-4 shadow-sm">
                        <div className="flex justify-between items-start mb-3 border-b border-slate-100 pb-2">
                          <div>
                            <h4 className="font-bold text-slate-900 text-lg">{n.type} Note</h4>
                            <div className="text-sm text-slate-500">Signed by: {n.createdBy}</div>
                          </div>
                          <div className="text-xs text-slate-400">
                            {new Date(n.createdAt).toLocaleString()}
                          </div>
                        </div>
                        <div className="text-slate-700 text-sm whitespace-pre-wrap">{n.note}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-full text-slate-500 bg-white border border-slate-200 rounded-xl">
              Select a resident to manage Progress Notes.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
