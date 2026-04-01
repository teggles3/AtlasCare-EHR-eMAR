export interface Resident {
  id?: string;
  facilityId: string;
  firstName: string;
  lastName: string;
  dob: string;
  room: string;
  bed?: string;
  codeStatus?: string;
  allergies?: string[];
  diagnoses?: string[];
  diet?: string;
  status: 'active' | 'discharged' | 'deceased' | 'hospital';
  createdAt: string;
  updatedAt?: string;
}

export interface Order {
  id?: string;
  residentId: string;
  facilityId: string;
  type: 'medication' | 'treatment' | 'lab' | 'diet' | 'pt';
  name: string;
  dose?: string;
  route?: string;
  frequency?: string;
  instructions?: string;
  isControlled?: boolean;
  status: 'active' | 'hold' | 'discontinued';
  orderedBy: string;
  orderedAt: string;
}

export interface MARLog {
  id?: string;
  residentId: string;
  orderId: string;
  facilityId: string;
  administeredAt: string;
  administeredBy: string;
  status: 'given' | 'held' | 'refused' | 'missed';
  notes?: string;
}

export interface ADLLog {
  id?: string;
  residentId: string;
  facilityId: string;
  loggedAt: string;
  loggedBy: string;
  bathing: 'Independent' | 'Assist' | 'Dependent';
  eating: 'Independent' | 'Assist' | 'Dependent';
  mobility: 'Independent' | 'Assist' | 'Dependent';
  notes?: string;
}

export interface ShiftReport {
  id?: string;
  facilityId: string;
  shift: 'Day' | 'Evening' | 'Night';
  date: string;
  reportedBy: string;
  notes: string;
  flaggedResidentIds?: string[];
  createdAt: string;
}

export interface IncidentReport {
  id?: string;
  facilityId: string;
  residentId?: string;
  incidentDate: string;
  reportedBy: string;
  type: 'Fall' | 'Medication Error' | 'Behavioral' | 'Other';
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  description: string;
  status: 'Open' | 'Under Review' | 'Closed';
  createdAt: string;
}

export interface VitalSign {
  id?: string;
  residentId: string;
  facilityId: string;
  temperature?: number;
  bloodPressure?: string;
  heartRate?: number;
  respiratoryRate?: number;
  oxygenSaturation?: number;
  recordedAt: string;
  recordedBy: string;
}

export interface ProgressNote {
  id?: string;
  residentId: string;
  facilityId: string;
  type: 'Nursing' | 'Physician' | 'Social Work' | 'Dietary' | 'Therapy';
  note: string;
  createdAt: string;
  createdBy: string;
}

export interface AuditLog {
  id?: string;
  facilityId: string;
  userId: string;
  collection: string;
  documentId: string;
  action: 'create' | 'update' | 'delete';
  timestamp: string;
}

export interface CarePlan {
  id?: string;
  residentId: string;
  facilityId: string;
  problem: string;
  goal: string;
  interventions: string[];
  status: 'active' | 'resolved';
  createdAt: string;
  createdBy: string;
  targetDate: string;
}

export interface User {
  uid: string;
  email: string;
  name: string;
  role: string;
  facilityId: string;
  active: boolean;
  createdAt: string;
}
