import React, { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-utils';
import { AuditLog, User } from '../types';

export default function AuditLogs({ facilityId }: { facilityId: string }) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facilityId) return;
    
    // Fetch users for mapping
    const uQ = query(collection(db, 'users'), where('facilityId', '==', facilityId));
    const unsubUsers = onSnapshot(uQ, (snapshot) => {
      const uData: User[] = [];
      snapshot.forEach(doc => uData.push({ ...doc.data() } as User));
      setUsers(uData);
    });

    // Fetch logs
    const q = query(collection(db, 'audit_logs'), where('facilityId', '==', facilityId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const logData: AuditLog[] = [];
      snapshot.forEach(doc => logData.push({ id: doc.id, ...doc.data() } as AuditLog));
      setLogs(logData.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.LIST, 'audit_logs'));
    
    return () => { unsubUsers(); unsubscribe(); };
  }, [facilityId]);

  if (loading) return <div className="p-8 text-center text-slate-500">Loading Audit Trail...</div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800">HIPAA Audit Trail</h2>
        <div className="text-sm text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
          Strictly Append-Only
        </div>
      </div>
      
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden h-[calc(100vh-180px)] flex flex-col">
        <div className="bg-slate-50 p-4 border-b border-slate-200 grid grid-cols-5 font-bold text-slate-700 text-sm">
          <div>Timestamp</div>
          <div>User</div>
          <div>Action</div>
          <div>Collection</div>
          <div>Document ID</div>
        </div>
        <div className="overflow-y-auto flex-1 p-2 space-y-1">
          {logs.length === 0 ? (
            <div className="text-center text-slate-500 p-8">No audit logs found.</div>
          ) : (
            logs.map(log => {
              const user = users.find(u => u.uid === log.userId);
              return (
                <div key={log.id} className="grid grid-cols-5 p-3 border-b border-slate-100 text-sm hover:bg-slate-50 transition-colors">
                  <div className="text-slate-600">{new Date(log.timestamp).toLocaleString()}</div>
                  <div className="font-medium text-slate-900">{user ? `${user.name} (${user.role})` : log.userId}</div>
                  <div>
                    <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${
                      log.action === 'create' ? 'bg-emerald-100 text-emerald-800' :
                      log.action === 'update' ? 'bg-amber-100 text-amber-800' :
                      log.action === 'get' ? 'bg-blue-100 text-blue-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {log.action === 'get' ? 'read' : log.action}
                    </span>
                  </div>
                  <div className="text-slate-600 font-mono text-xs mt-0.5">{log.collection}</div>
                  <div className="text-slate-400 font-mono text-xs mt-0.5 truncate pr-4" title={log.documentId}>{log.documentId}</div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
