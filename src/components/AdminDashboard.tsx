import { useState, useEffect } from 'react';
import { db, collection, query, where, onSnapshot, doc, updateDoc } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/firestore-utils';
import { User } from '../types';

export default function AdminDashboard({ facilityId }: { facilityId: string }) {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!facilityId) return;
    const q = query(collection(db, 'users'), where('facilityId', '==', facilityId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const userData: User[] = [];
      snapshot.forEach(doc => {
        userData.push({ uid: doc.id, ...doc.data() } as User);
      });
      setUsers(userData);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    });
    return () => unsubscribe();
  }, [facilityId]);

  const updateRole = async (uid: string, newRole: string) => {
    try {
      await updateDoc(doc(db, 'users', uid), { role: newRole });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  };

  if (loading) return <div className="p-8 text-center text-slate-500">Loading users...</div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold text-slate-800">Role Management</h2>
        <div className="bg-sky-100 text-sky-800 px-3 py-1 rounded-full font-bold text-sm">
          {users.length} Active Users
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-4 font-bold">Name</th>
              <th className="p-4 font-bold">Email</th>
              <th className="p-4 font-bold">Role</th>
              <th className="p-4 font-bold">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map(u => (
              <tr key={u.uid} className="hover:bg-slate-50">
                <td className="p-4 font-bold text-slate-900">{u.name}</td>
                <td className="p-4 text-slate-600">{u.email}</td>
                <td className="p-4">
                  <select
                    value={u.role}
                    onChange={(e) => updateRole(u.uid, e.target.value)}
                    className="border border-slate-300 rounded px-2 py-1 text-sm focus:border-sky-500 focus:ring-1 focus:ring-sky-500 outline-none"
                  >
                    <option value="RN">RN</option>
                    <option value="LPN">LPN</option>
                    <option value="CNA">CNA</option>
                    <option value="MD">MD</option>
                    <option value="Pharm">Pharm</option>
                    <option value="DON">DON</option>
                    <option value="Admin">Admin</option>
                  </select>
                </td>
                <td className="p-4 text-slate-600">{new Date(u.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
