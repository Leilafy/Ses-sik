export type Role = 'Admin' | 'Ses & Işık Müdürü' | 'Ses & Işık Müdür Yardımcısı' | 'Etkinlik Müdürü' | 'Etkinlik Müdür Yardımcısı' | 'Sahne Müdürü' | 'Etkinlik Koordinatörü' | 'Ekip Personeli' | 'Eğlence Müdürü' | 'Eğlence Müdürü Asistanı' | 'Asistan';

export interface User {
  id: string;
  full_name: string;
  role: Role;
  job_positions?: string[];
  assigned_areas?: string[];
  active: boolean;
  avatar_url?: string;
  username?: string;
  phone?: string;
  email?: string;
  isTemporary?: boolean;
}

export interface JobPosition {
  id: string;
  title: string;
}

export interface Area {
  id: string;
  name: string;
  type: string;
  capacity?: number;
  tech_specs?: string;
  notes?: string;
  active: boolean;
}

export interface Group {
  id: string;
  name: string;
  type: string;
  member_count?: number;
  contact_info?: string;
  standard_rider?: string;
  tech_notes?: string;
  past_performance_notes?: string;
}

export interface EventData {
  id: string;
  title: string;
  type: string;
  date: string; // ISO date or 'STANDART'
  time: string;
  area_id: string;
  artist_group_id: string;
  status: 'Draft' | 'Upcoming' | 'Active' | 'Completed' | 'Cancelled';
  notes?: string;
  is_standard?: boolean;
}

export interface InventoryItem {
  id: string;
  category: 'Audio' | 'Light' | 'Visual' | 'Stage' | 'Tech' | 'Other';
  brand_model: string;
  serial_no?: string;
  instances?: any[];
  quantity: number;
  location: string;
  status: 'Available' | 'In Use' | 'Maintenance' | 'Broken';
  next_maintenance_date?: string;
}

export interface Rider {
  id: string;
  event_id: string;
  version: number;
  is_template: boolean;
  template_name?: string;
}

export interface RiderItem {
  id: string;
  rider_id: string;
  category: string;
  inventory_id?: string;
  custom_item?: string;
  quantity: number;
  notes?: string;
  is_optional: boolean;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Available' | 'Missing' | 'None';
}

export interface TaskInstance {
  id: string;
  event_id?: string;
  shift_id?: string;
  title: string;
  description?: string;
  assignee_id?: string;
  status: 'Todo' | 'InProgress' | 'Done' | 'Delayed';
  due_date?: string;
  priority?: 'Normal' | 'Critical';
}

export interface ShiftTemplate {
  id: string;
  title: string;
  department: string;
  tasks?: any[];
}

export interface Shift {
  id: string;
  date: string;
  name: string;
  start_time: string;
  end_time: string;
  department: string;
  template_id?: string;
  assignees?: string[]; // Array of UUIDs
}

export interface Checklist {
  id: string;
  event_id: string;
  title: string;
  items: { text: string; done: boolean }[];
  approved_by?: string;
}

export interface IssueReport {
  id: string;
  event_id?: string;
  inventory_id?: string;
  reported_by: string;
  description: string;
  notes?: string;
  status: 'Open' | 'Solving' | 'Closed';
  issue_date: string;
  created_at?: string;
}
