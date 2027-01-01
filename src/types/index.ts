export type Role = "farmer" | "admin";
export interface User {
  id: string;
  name: string;
  email: string;
  mobile: string;
  district: string;
  role: Role;
  verified?: boolean;
  verification_queued?: boolean;
  status: "Active" | "Suspended";
  created: string;
}
export interface Farm {
  name: string;
  district: string;
  tehsil: string;
  village: string;
  gps: string;
  acres: string;
  crop: string;
  language: string;
}
export interface Analysis {
  id: string;
  owner: string;
  type: "soil" | "leaf";
  prediction: string | null;
  confidence: number | null;
  model: string | null;
  status?: "Manual" | "Awaiting inference";
  date: string;
  location: string;
  image: string;
  saved: boolean;
}
export interface DatasetImage {
  id: string;
  type: "soil" | "leaf";
  label: string;
  district: string;
  tehsil: string;
  village: string;
  gps: string;
  date: string;
  collector: string;
  lighting: string;
  source: string;
  review: string;
  reviewer: string;
  version: string;
  field: string;
  image: string;
  fingerprint?: string;
}
export interface Knowledge {
  id: string;
  title: string;
  category: string;
  crop: string;
  soil: string;
  disease: string;
  language: string;
  content: string;
  source: string;
  reviewer: string;
  status: string;
  updated: string;
}
export interface Feedback {
  id: string;
  owner: string;
  name: string;
  rating: number;
  content: string;
  type: string;
  analysis: string;
  status: string;
  date: string;
}
export interface Audit {
  actor_role?: Role;
  id: string;
  admin: string;
  action: string;
  target: string;
  date: string;
}
export interface Model {
  id: string;
  name: string;
  version: string;
  dataset: string;
  date: string;
  status: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
}
export interface Alert {
  id: string;
  title: string;
  severity: string;
  action: string;
  date: string;
  read: boolean;
  muted: boolean;
}
export interface Recommendation {
  id: string;
  owner: string;
  type: string;
  title: string;
  content: string;
  date: string;
}
export interface Message {
  id: string;
  role: "user" | "assistant";
  text: string;
  vote?: string;
}
export interface Conversation {
  id: string;
  owner: string;
  title: string;
  messages: Message[];
}
export interface QueueItem {
  id: string;
  owner: string;
  type: "soil" | "leaf";
  image: string;
  date: string;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
