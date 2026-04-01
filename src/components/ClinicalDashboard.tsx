import React, { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-utils';
import { Resident, Order, IncidentReport, ShiftReport } from '../types';

export default function ClinicalDashboard({ facilityId }: { facilityId: string }) {
  const [residents, setResidents] = useState<Resident[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [incidents, setIncidents] = useState<IncidentReport[]>([]);
  const [shiftReports, setShiftReports] = useState<ShiftReport[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facilityId) return;
    
    // Fetch active residents
    const resQ = query(collection(db, 'residents'), where('facilityId', '==', facilityId));
    const unsubRes = onSnapshot(resQ, (snapshot) => {
      const resData: Resident[] = [];
      snapshot.forEach(doc => {
        const data = doc.data() as Resident;
        if (data.status === 'active') {
          resData.push({ id: doc.id, ...data });
        }
      });
      setResidents(resData);
    });

    // Fetch active orders
    const ordQ = query(collection(db, 'orders'), where('facilityId', '==', facilityId));
    const unsubOrd = onSnapshot(ordQ, (snapshot) => {
      const ordData: Order[] = [];
      snapshot.forEach(doc => {
        const data = doc.data() as Order;
        if (data.status === 'active') {
          ordData.push({ id: doc.id, ...data });
        }
      });
      setOrders(ordData);
    });

    // Fetch recent incidents (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const incQ = query(collection(db, 'incidents'), where('facilityId', '==', facilityId));
    const unsubInc = onSnapshot(incQ, (snapshot) => {
      const incData: IncidentReport[] = [];
      snapshot.forEach(doc => {
        const data = doc.data() as IncidentReport;
        if (new Date(data.incidentDate) >= sevenDaysAgo) {
          incData.push({ id: doc.id, ...data });
        }
      });
      setIncidents(incData.sort((a, b) => new Date(b.incidentDate).getTime() - new Date(a.incidentDate).getTime()));
    });

    // Fetch recent shift reports (last 24 hours)
    const oneDayAgo = new Date();
    oneDayAgo.setDate(oneDayAgo.getDate() - 1);
    const shiftQ = query(collection(db, 'shift_reports'), where('facilityId', '==', facilityId));
    const unsubShift = onSnapshot(shiftQ, (snapshot) => {
      const shiftData: ShiftReport[] = [];
      snapshot.forEach(doc => {
        const data = doc.data() as ShiftReport;
        if (new Date(data.createdAt) >= oneDayAgo) {
          shiftData.push({ id: doc.id, ...data });
        }
      });
      setShiftReports(shiftData.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()));
      setLoading(false);
    });
    
    return () => { unsubRes(); unsubOrd(); unsubInc(); unsubShift(); };
  }, [facilityId]);

  if (loading) return <div className="p-8 text-center text-slate-500">Loading Clinical Dashboard...</div>;

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-800">Clinical Dashboard</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">Active Census</div>
          <div className="text-3xl font-black text-sky-700">{residents.length}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">Active Orders</div>
          <div className="text-3xl font-black text-emerald-700">{orders.length}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">Recent Incidents (7d)</div>
          <div className="text-3xl font-black text-red-600">{incidents.length}</div>
        </div>
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-1">Shift Reports (24h)</div>
          <div className="text-3xl font-black text-purple-700">{shiftReports.length}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col h-[400px]">
          <div className="bg-slate-50 p-4 border-b border-slate-200 flex justify-between items-center">
            <h3 className="font-bold text-slate-800 text-lg">Recent Incidents</h3>
            <span className="bg-red-100 text-red-800 text-xs font-bold px-2 py-1 rounded-full">Action Required</span>
          </div>
          <div className="overflow-y-auto flex-1 p-4 space-y-3">
            {incidents.length === 0 ? (
              <div className="text-center text-slate-500 p-4">No recent incidents.</div>
            ) : (
              incidents.map(inc => {
                const res = residents.find(r => r.id === inc.residentId);
                return (
                  <div key={inc.id} className="border border-slate-100 bg-slate-50 rounded-lg p-3 text-sm">
                    <div className="flex justify-between items-start mb-1">
                      <div className="font-bold text-slate-800">{inc.type} <span className="text-slate-500 font-normal">({inc.severity})</span></div>
                      <div className="text-xs text-slate-500">{new Date(inc.incidentDate).toLocaleDateString()}</div>
                    </div>
                    {res && <div className="text-sky-700 font-medium text-xs mb-1">Resident: {res.lastName}, {res.firstName}</div>}
                    <div className="text-slate-600 truncate">{inc.description}</div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col h-[400px]">
          <div className="bg-slate-50 p-4 border-b border-slate-200 flex justify-between items-center">
            <h3 className="font-bold text-slate-800 text-lg">Latest Shift Reports</h3>
            <span className="bg-purple-100 text-purple-800 text-xs font-bold px-2 py-1 rounded-full">Last 24h</span>
          </div>
          <div className="overflow-y-auto flex-1 p-4 space-y-3">
            {shiftReports.length === 0 ? (
              <div className="text-center text-slate-500 p-4">No recent shift reports.</div>
            ) : (
              shiftReports.map(report => (
                <div key={report.id} className="border border-slate-100 bg-slate-50 rounded-lg p-3 text-sm">
                  <div className="flex justify-between items-start mb-1">
                    <div className="font-bold text-slate-800">{report.shift} Shift</div>
                    <div className="text-xs text-slate-500">{new Date(report.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                  </div>
                  <div className="text-slate-500 text-xs mb-1">By: {report.reportedBy}</div>
                  <div className="text-slate-600 line-clamp-2">{report.notes}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
