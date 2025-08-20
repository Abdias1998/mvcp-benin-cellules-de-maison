export interface InvitedPerson {
  id: string;
  name: string;
  contact: string;
  address: string;
}

export interface Visit {
  id: string;
  name: string;
  subject: string;
  need: string;
}

export interface Report {
  id: string;
  cellDate: string;
  region: string;
  leaderName: string;
  leaderContact: string;
  registeredMembers: number;
  attendees: number;
  absentees: number;
  invitedPeople: InvitedPerson[];
  totalPresent: number;
  visitSchedule: string;
  visitsMade: Visit[];
  bibleStudy: string;
  miracleHour: string;
  sundayServiceAttendance: string;
  evangelismOuting: string;
  message: string;
  submittedAt: string; // ISO String
}

export enum UserRole {
    NATIONAL_COORDINATOR = 'national_coordinator',
    REGIONAL_PASTOR = 'regional_pastor',
}

export interface User {
  uid: string;
  email: string;
  role: UserRole;
  region?: string; // Only for regional pastors
  name: string;
}

// Used for creating or updating a pastor
export interface PastorData {
    uid?: string; // UID is not present on creation
    email: string;
    name: string;
    region: string;
    password?: string; // Only for creation
}