/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { auth, db, signInWithPopup, googleProvider, signOut, doc, getDoc, setDoc } from './firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { useAutoLogout } from './hooks/useAutoLogout';
import ClinicalDashboard from './components/ClinicalDashboard';
import ResidentManagement from './components/ResidentManagement';
import HospitalTransfers from './components/HospitalTransfers';
import OrdersManagement from './components/OrdersManagement';
import PhysicianOrderEntry from './components/PhysicianOrderEntry';
import PharmacyInterface from './components/PharmacyInterface';
import ShiftReporting from './components/ShiftReporting';
import CarePlans from './components/CarePlans';
import IncidentReports from './components/IncidentReports';
import CensusManagement from './components/CensusManagement';
import AdminDashboard from './components/AdminDashboard';
import VitalsFlowsheet from './components/VitalsFlowsheet';
import ProgressNotes from './components/ProgressNotes';
import AuditLogs from './components/AuditLogs';
import EPrescribing from './components/EPrescribing';
import InfectionControl from './components/InfectionControl';
import MDSAssessments from './components/MDSAssessments';
import MAR from './components/MAR';

export default function App() {
  useAutoLogout(15); // 15 minutes auto-logout
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userData, setUserData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'residents' | 'orders' | 'transfers' | 'cpoe' | 'pharmacy' | 'shift' | 'careplans' | 'incidents' | 'census' | 'admin' | 'vitals' | 'notes' | 'audit' | 'erx' | 'infections' | 'mds' | 'mar'>('dashboard');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Ensure user document exists in Firestore
        const userRef = doc(db, 'users', currentUser.uid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          const newUserData = {
            uid: currentUser.uid,
            email: currentUser.email,
            name: currentUser.displayName || 'Unknown User',
            role: 'RN', // Default role for demo
            facilityId: 'facility_001',
            active: true,
            createdAt: new Date().toISOString()
          };
          await setDoc(userRef, newUserData);
          setUserData(newUserData);
        } else {
          setUserData(userSnap.data());
        }
      } else {
        setUserData(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error("Login error:", error);
      alert("Failed to sign in. Please try again.");
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>Loading AtlasCare PRO...</div>;
  }

  if (!user) {
    return (
      <div id="loginScreen" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #0ea5e9, #0284c7)', padding: '20px' }}>
        <div className="login-card" style={{ background: 'white', padding: '40px', borderRadius: '20px', maxWidth: '420px', width: '100%', boxShadow: '0 25px 70px rgba(0,0,0,0.4)' }}>
          <div className="login-logo" style={{ textAlign: 'center', fontSize: '72px', marginBottom: '20px' }}>🏥</div>
          <h1 className="login-title" style={{ fontSize: '32px', fontWeight: 900, textAlign: 'center', marginBottom: '10px' }}>AtlasCare <span style={{ color: '#10b981' }}>PRO</span></h1>
          <p className="login-subtitle" style={{ textAlign: 'center', color: '#64748b', marginBottom: '30px', fontSize: '15px' }}>Secure EHR/eMAR System</p>
          
          <button className="btn-login" onClick={handleLogin} style={{ width: '100%', padding: '18px', background: 'linear-gradient(135deg, #0ea5e9, #0284c7)', color: 'white', border: 'none', borderRadius: '12px', fontSize: '17px', fontWeight: 800, cursor: 'pointer', boxShadow: '0 8px 20px rgba(14,165,233,0.3)', transition: 'all 0.2s' }}>
            🔒 Sign In with Google
          </button>
          
          <div className="demo-hint" style={{ marginTop: '20px', padding: '16px', background: '#e0f2fe', borderRadius: '12px', textAlign: 'center', fontSize: '13px', color: '#0369a1', lineHeight: 1.6 }}>
            <strong>🚀 AtlasCare PRO v3.0</strong><br/>
            HIPAA-Compliant Backend Enabled<br/>
            <span style={{ color: '#0369a1' }}>Authentication · Audit Trails · Data Persistence</span>
          </div>
        </div>
      </div>
    );
  }

  const facilityId = 'facility_001'; // Hardcoded for demo purposes

  return (
    <div className="min-h-screen bg-slate-50 font-sans flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex justify-between items-center shadow-sm z-10">
        <div className="flex items-center gap-3">
          <span className="text-2xl">🏥</span>
          <h1 className="text-xl font-black text-sky-600 tracking-tight">AtlasCare <span className="text-emerald-500">PRO</span></h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-sm font-bold text-slate-700">{user.displayName} <span className="text-slate-400 font-normal">({user.email})</span></div>
          <button onClick={handleLogout} className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2 px-4 rounded-lg transition-colors text-sm">
            Sign Out
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-64 bg-white border-r border-slate-200 p-4 flex flex-col gap-2 overflow-y-auto">
          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 mt-2 px-4">Overview</div>
          <button 
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'dashboard' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">📈</span> Clinical Dashboard
          </button>

          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 mt-4 px-4">Clinical</div>
          <button 
            onClick={() => setActiveTab('residents')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'residents' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">👥</span> Resident Management
          </button>
          <button 
            onClick={() => setActiveTab('vitals')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'vitals' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">❤️</span> Vitals Flowsheet
          </button>
          <button 
            onClick={() => setActiveTab('mar')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'mar' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">💊</span> eMAR / eTAR
          </button>
          <button 
            onClick={() => setActiveTab('notes')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'notes' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">✍️</span> Progress Notes
          </button>
          <button 
            onClick={() => setActiveTab('orders')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'orders' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">📋</span> Active Orders
          </button>
          <button 
            onClick={() => setActiveTab('cpoe')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'cpoe' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">📝</span> Physician Orders
          </button>
          <button 
            onClick={() => setActiveTab('erx')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'erx' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">📡</span> e-Prescribing (eRx)
          </button>
          <button 
            onClick={() => setActiveTab('pharmacy')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'pharmacy' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">💊</span> Pharmacy & Meds
          </button>
          <button 
            onClick={() => setActiveTab('careplans')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'careplans' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">🛏️</span> Care Plans & ADLs
          </button>
          <button 
            onClick={() => setActiveTab('mds')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'mds' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">📋</span> MDS 3.0 Assessments
          </button>

          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 mt-4 px-4">Operations</div>
          <button 
            onClick={() => setActiveTab('transfers')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'transfers' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">🚑</span> Hospital Transfers
          </button>
          <button 
            onClick={() => setActiveTab('shift')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'shift' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">🔄</span> Shift Reporting
          </button>
          <button 
            onClick={() => setActiveTab('incidents')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'incidents' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">⚠️</span> Incident Reports
          </button>
          <button 
            onClick={() => setActiveTab('infections')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'infections' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">🦠</span> Infection Control
          </button>
          <button 
            onClick={() => setActiveTab('census')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'census' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
          >
            <span className="text-xl">📊</span> Census & Admin
          </button>

          {userData?.role === 'Admin' && (
            <>
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 mt-4 px-4">System & Compliance</div>
              <button 
                onClick={() => setActiveTab('admin')}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'admin' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
              >
                <span className="text-xl">⚙️</span> Role Management
              </button>
              <button 
                onClick={() => setActiveTab('audit')}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold text-sm transition-colors ${activeTab === 'audit' ? 'bg-sky-50 text-sky-700' : 'text-slate-600 hover:bg-slate-50'}`}
              >
                <span className="text-xl">🔒</span> HIPAA Audit Trail
              </button>
            </>
          )}
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-8 overflow-y-auto">
          <div className="max-w-6xl mx-auto">
            {activeTab === 'dashboard' && <ClinicalDashboard facilityId={facilityId} />}
            {activeTab === 'residents' && <ResidentManagement facilityId={facilityId} user={user} />}
            {activeTab === 'vitals' && <VitalsFlowsheet facilityId={facilityId} user={user} />}
            {activeTab === 'mar' && <MAR facilityId={facilityId} user={user} />}
            {activeTab === 'notes' && <ProgressNotes facilityId={facilityId} user={user} />}
            {activeTab === 'orders' && <OrdersManagement facilityId={facilityId} />}
            {activeTab === 'transfers' && <HospitalTransfers facilityId={facilityId} onAdmitted={() => setActiveTab('residents')} />}
            {activeTab === 'cpoe' && <PhysicianOrderEntry facilityId={facilityId} />}
            {activeTab === 'erx' && <EPrescribing facilityId={facilityId} user={user} />}
            {activeTab === 'pharmacy' && <PharmacyInterface facilityId={facilityId} user={user} />}
            {activeTab === 'shift' && <ShiftReporting facilityId={facilityId} user={user} />}
            {activeTab === 'careplans' && <CarePlans facilityId={facilityId} user={user} />}
            {activeTab === 'mds' && <MDSAssessments facilityId={facilityId} user={user} />}
            {activeTab === 'incidents' && <IncidentReports facilityId={facilityId} user={user} />}
            {activeTab === 'infections' && <InfectionControl facilityId={facilityId} user={user} />}
            {activeTab === 'census' && <CensusManagement facilityId={facilityId} />}
            {activeTab === 'admin' && <AdminDashboard facilityId={facilityId} />}
            {activeTab === 'audit' && <AuditLogs facilityId={facilityId} />}
          </div>
        </main>
      </div>
    </div>
  );
}
