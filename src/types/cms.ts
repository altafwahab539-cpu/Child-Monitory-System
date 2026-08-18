export type UserRole = 'parent' | 'child' | 'admin';

export interface User {
  id: string;
  email: string;
  role: UserRole;
  createdAt: string;
  status?: 'Active' | 'Suspended';
}

export interface Parent {
  id: string;
  userId: string;
  name: string;
  phone: string;
  subscriptionStatus: 'free' | 'premium' | 'expired';
  stripeCustomerId?: string;
  createdAt: string;
}

export interface Child {
  id: string;
  parentId: string;
  userId: string;
  name: string;
  deviceId: string;
  pairingCode: string;
  isPaired: boolean;
  createdAt: string;
}

export interface Device {
  id: string;
  childId: string;
  model: string;
  osVersion: string;
  batteryLevel: number;
  isCharging: boolean;
  batteryHealth: 'Good' | 'Fair' | 'Replace';
  batteryTemp: number; // in Celsius
  internetStatus: 'connected' | 'disconnected';
  wifiName: string;
  isOnline: boolean;
  lastUpdated: string;
}

export interface Location {
  id: string;
  deviceId: string;
  latitude: number;
  longitude: number;
  speed: number; // in km/h
  heading: number; // in degrees
  accuracy: number; // in meters
  altitude: number; // in meters
  timestamp: string;
}

export interface LocationHistory {
  id: string;
  deviceId: string;
  latitude: number;
  longitude: number;
  speed: number;
  heading?: number;
  timestamp: string;
}

export type SafetyZoneType = 'Home' | 'School' | 'Tuition' | 'Playground' | 'Grandparents' | 'Hospital';

export interface SafetyZone {
  id: string;
  parentId: string;
  name: string;
  type: SafetyZoneType;
  latitude: number;
  longitude: number;
  radius: number; // in meters
  isActive: boolean;
  createdAt: string;
}

export type NotificationType =
  | 'battery_low'
  | 'battery_full'
  | 'geofence_enter'
  | 'geofence_exit'
  | 'sos'
  | 'device_offline'
  | 'location_disabled'
  | 'internet_off'
  | 'late_arrival'
  | 'stayed_too_long';

export interface Notification {
  id: string;
  parentId: string;
  childId: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  timestamp: string;
}

export interface AppUsageItem {
  appName: string;
  durationMins: number;
  category: 'Gaming' | 'Social Media' | 'Educational' | 'Entertainment' | 'System';
}

export interface Report {
  id: string;
  childId: string;
  date: string; // YYYY-MM-DD
  screenTimeMins: number;
  appUsage: AppUsageItem[];
  categoriesSummary: Record<string, number>;
  createdAt: string;
}

export interface Subscription {
  id: string;
  parentId: string;
  planName: 'Basic Free' | 'Pro Monthly' | 'Family Annual';
  status: 'active' | 'canceled' | 'past_due' | 'trialing';
  price: number;
  currentPeriodEnd: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  parentId: string;
  subscriptionId: string;
  amount: number;
  status: 'succeeded' | 'failed' | 'pending';
  transactionId: string;
  createdAt: string;
}

export interface AppBlockRule {
  appName: string;
  isBlocked: boolean;
  dailyLimitMins?: number;
}

export interface Settings {
  id: string;
  parentId: string;
  appBlockRules: AppBlockRule[];
  screenTimeLimitMins: number;
  geofenceAlertsEnabled: boolean;
  sosContacts: string[]; // list of phone numbers / names
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  userId: string;
  userEmail: string;
  role: UserRole;
  action: string;
  ipAddress: string;
  details: string;
  timestamp: string;
}
