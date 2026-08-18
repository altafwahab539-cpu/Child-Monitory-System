import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import jwt from 'jsonwebtoken';
import { 
  User, Parent, Child, Device, Location, LocationHistory, 
  SafetyZone, Notification, Report, Subscription, Payment, Settings, ActivityLog 
} from './src/types/cms';

const PORT = 3000;

// ==========================================
// MOCK POSTGRESQL DATABASE STORE (IN-MEMORY)
// ==========================================
const db = {
  users: [] as User[],
  parents: [] as Parent[],
  children: [] as Child[],
  devices: [] as Device[],
  locations: [] as Location[],
  locationHistories: [] as LocationHistory[],
  safetyZones: [] as SafetyZone[],
  notifications: [] as Notification[],
  reports: [] as Report[],
  subscriptions: [] as Subscription[],
  payments: [] as Payment[],
  settings: [] as Settings[],
  activityLogs: [] as ActivityLog[]
};

// Helper to log actions
function logActivity(userId: string, email: string, role: 'parent' | 'child' | 'admin', action: string, details: string) {
  const log: ActivityLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    userId,
    userEmail: email,
    role,
    action,
    ipAddress: '127.0.0.1',
    details,
    timestamp: new Date().toISOString()
  };
  db.activityLogs.unshift(log);
  if (db.activityLogs.length > 500) {
    db.activityLogs.pop();
  }
}

// Haversine formula for geofence containment
function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3; // Earth radius in meters
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const deltaPhi = (lat2 - lat1) * Math.PI / 180;
  const deltaLambda = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // in meters
}

// SEED DATABASE WITH HIGH-FIDELITY INITIAL RECORDS
function seedDatabase() {
  const now = new Date().toISOString();
  
  // 1. Users
  const parentUser: User = { id: 'u-parent-1', email: 'parent@cms.com', role: 'parent', createdAt: now, status: 'Active' };
  const childUser: User = { id: 'u-child-1', email: 'john@cms.com', role: 'child', createdAt: now, status: 'Active' };
  const adminUser: User = { id: 'u-admin-1', email: 'admin@cms.com', role: 'admin', createdAt: now, status: 'Active' };
  db.users.push(parentUser, childUser, adminUser);

  // 2. Parents
  const parent: Parent = {
    id: 'p-parent-1',
    userId: 'u-parent-1',
    name: 'Sarah Connor',
    phone: '+1 (555) 0199',
    subscriptionStatus: 'premium',
    stripeCustomerId: 'cus_Q8r9sX2tB',
    createdAt: now
  };
  db.parents.push(parent);

  // 3. Children
  const child: Child = {
    id: 'c-child-1',
    parentId: 'p-parent-1',
    userId: 'u-child-1',
    name: 'John Connor',
    deviceId: 'd-iphone-13',
    pairingCode: 'CMS-8842',
    isPaired: true,
    createdAt: now
  };
  db.children.push(child);

  // 4. Devices
  const device: Device = {
    id: 'd-iphone-13',
    childId: 'c-child-1',
    model: 'iPhone 13 Pro',
    osVersion: 'iOS 17.5',
    batteryLevel: 82,
    isCharging: false,
    batteryHealth: 'Good',
    batteryTemp: 32.5,
    internetStatus: 'connected',
    wifiName: 'Cyberdyne_Secure',
    isOnline: true,
    lastUpdated: now
  };
  db.devices.push(device);

  // 5. Locations & History
  const SF_HOME = { lat: 37.7749, lng: -122.4194 }; // SF Center (Home)
  const SF_SCHOOL = { lat: 37.7850, lng: -122.4300 }; // SF School
  const SF_PLAYGROUND = { lat: 37.7600, lng: -122.4150 }; // SF Playground
  
  const initialLoc: Location = {
    id: 'l-curr-1',
    deviceId: 'd-iphone-13',
    latitude: SF_HOME.lat,
    longitude: SF_HOME.lng,
    speed: 0,
    heading: 90,
    accuracy: 8,
    altitude: 42,
    timestamp: now
  };
  db.locations.push(initialLoc);

  // Seed location histories representing a journey
  const historyPoints = [
    { lat: 37.7749, lng: -122.4194, speed: 0, minsAgo: 60 },
    { lat: 37.7770, lng: -122.4215, speed: 18, minsAgo: 50 },
    { lat: 37.7810, lng: -122.4250, speed: 25, minsAgo: 40 },
    { lat: 37.7850, lng: -122.4300, speed: 5, minsAgo: 30 }, // At School
    { lat: 37.7845, lng: -122.4290, speed: 0, minsAgo: 20 },
    { lat: 37.7700, lng: -122.4220, speed: 30, minsAgo: 10 },
    { lat: 37.7600, lng: -122.4150, speed: 12, minsAgo: 5 }, // At Playground
  ];

  historyPoints.forEach((p, idx) => {
    const pTime = new Date(Date.now() - p.minsAgo * 60000).toISOString();
    db.locationHistories.push({
      id: `h-${idx}`,
      deviceId: 'd-iphone-13',
      latitude: p.lat,
      longitude: p.lng,
      speed: p.speed,
      timestamp: pTime
    });
  });

  // 6. Safety Zones
  const zoneHome: SafetyZone = {
    id: 'z-home',
    parentId: 'p-parent-1',
    name: 'Home Sanctuary',
    type: 'Home',
    latitude: SF_HOME.lat,
    longitude: SF_HOME.lng,
    radius: 150,
    isActive: true,
    createdAt: now
  };
  const zoneSchool: SafetyZone = {
    id: 'z-school',
    parentId: 'p-parent-1',
    name: 'Lincoln High School',
    type: 'School',
    latitude: SF_SCHOOL.lat,
    longitude: SF_SCHOOL.lng,
    radius: 200,
    isActive: true,
    createdAt: now
  };
  const zonePlayground: SafetyZone = {
    id: 'z-playground',
    parentId: 'p-parent-1',
    name: 'Mission Dolores Park',
    type: 'Playground',
    latitude: SF_PLAYGROUND.lat,
    longitude: SF_PLAYGROUND.lng,
    radius: 180,
    isActive: true,
    createdAt: now
  };
  db.safetyZones.push(zoneHome, zoneSchool, zonePlayground);

  // 7. Notifications
  db.notifications.push(
    {
      id: 'n-1',
      parentId: 'p-parent-1',
      childId: 'c-child-1',
      title: 'Low Battery Alert',
      message: "John's device battery is critically low at 14%.",
      type: 'battery_low',
      isRead: false,
      timestamp: new Date(Date.now() - 45 * 60000).toISOString()
    },
    {
      id: 'n-2',
      parentId: 'p-parent-1',
      childId: 'c-child-1',
      title: 'Safety Zone Entered',
      message: 'John Connor entered Lincoln High School safe zone.',
      type: 'geofence_enter',
      isRead: true,
      timestamp: new Date(Date.now() - 30 * 60000).toISOString()
    },
    {
      id: 'n-3',
      parentId: 'p-parent-1',
      childId: 'c-child-1',
      title: 'Safety Zone Exited',
      message: 'John Connor exited Lincoln High School safe zone.',
      type: 'geofence_exit',
      isRead: true,
      timestamp: new Date(Date.now() - 10 * 60000).toISOString()
    }
  );

  // 8. Reports
  const reportToday: Report = {
    id: 'r-today',
    childId: 'c-child-1',
    date: new Date().toISOString().split('T')[0],
    screenTimeMins: 145,
    appUsage: [
      { appName: 'Roblox', durationMins: 55, category: 'Gaming' },
      { appName: 'TikTok', durationMins: 40, category: 'Social Media' },
      { appName: 'Duolingo', durationMins: 25, category: 'Educational' },
      { appName: 'YouTube Kids', durationMins: 15, category: 'Entertainment' },
      { appName: 'Apple Maps', durationMins: 10, category: 'System' }
    ],
    categoriesSummary: {
      'Gaming': 55,
      'Social Media': 40,
      'Educational': 25,
      'Entertainment': 15,
      'System': 10
    },
    createdAt: now
  };
  db.reports.push(reportToday);

  // 9. Subscriptions
  const subscription: Subscription = {
    id: 'sub-premium-1',
    parentId: 'p-parent-1',
    planName: 'Pro Monthly',
    status: 'active',
    price: 9.99,
    currentPeriodEnd: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
  };
  db.subscriptions.push(subscription);

  // 10. Payments
  const payment1: Payment = {
    id: 'pay-1',
    parentId: 'p-parent-1',
    subscriptionId: 'sub-premium-1',
    amount: 9.99,
    status: 'succeeded',
    transactionId: 'ch_3N8zY5L8s',
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
  };
  db.payments.push(payment1);

  // 11. Settings
  const setting: Settings = {
    id: 'set-parent-1',
    parentId: 'p-parent-1',
    appBlockRules: [
      { appName: 'Roblox', isBlocked: false, dailyLimitMins: 60 },
      { appName: 'TikTok', isBlocked: true },
      { appName: 'Instagram', isBlocked: true },
      { appName: 'Duolingo', isBlocked: false },
      { appName: 'Minecraft', isBlocked: false, dailyLimitMins: 45 }
    ],
    screenTimeLimitMins: 180,
    geofenceAlertsEnabled: true,
    sosContacts: ['Sarah Connor (+1 555-0199)', 'Emergency Services (911)'],
    createdAt: now
  };
  db.settings.push(setting);

  // Logs
  logActivity('u-parent-1', 'parent@cms.com', 'parent', 'USER_SIGNUP', 'Sarah Connor registered an account.');
  logActivity('u-parent-1', 'parent@cms.com', 'parent', 'DEVICE_PAIRING', 'iPhone 13 Pro successfully paired with pairing code CMS-8842.');
}

seedDatabase();

// ==========================================
// REAL-TIME SIMULATION ENGINE
// ==========================================
// Simulates the kid moving between locations in San Francisco
const simulationRoute = [
  { name: 'Home', lat: 37.7749, lng: -122.4194 },
  { name: 'Transit Node 1', lat: 37.7780, lng: -122.4230 },
  { name: 'Lincoln School Entry', lat: 37.7845, lng: -122.4285 },
  { name: 'Lincoln High School', lat: 37.7850, lng: -122.4300 },
  { name: 'Lincoln School Library', lat: 37.7855, lng: -122.4305 },
  { name: 'Transit Node 2', lat: 37.7720, lng: -122.4220 },
  { name: 'Mission Dolores Park', lat: 37.7600, lng: -122.4150 },
  { name: 'Ice Cream Shop', lat: 37.7610, lng: -122.4140 },
  { name: 'Transit Node 3', lat: 37.7680, lng: -122.4170 }
];

let routeIndex = 0;
let simulationActive = true;
let currentZoneState: Record<string, boolean> = {}; // Tracks which safety zones the child is currently inside

function tickSimulation() {
  if (!simulationActive) return;

  const childDevice = db.devices.find(d => d.id === 'd-iphone-13');
  const childLoc = db.locations.find(l => l.deviceId === 'd-iphone-13');
  
  if (!childDevice || !childLoc) return;

  // 1. Move location along the route
  // Introduce a slight random noise to make the path feel alive
  const targetPoint = simulationRoute[routeIndex];
  const noiseLat = (Math.random() - 0.5) * 0.00015;
  const noiseLng = (Math.random() - 0.5) * 0.00015;

  const oldLat = childLoc.latitude;
  const oldLng = childLoc.longitude;

  childLoc.latitude = targetPoint.lat + noiseLat;
  childLoc.longitude = targetPoint.lng + noiseLng;
  childLoc.timestamp = new Date().toISOString();
  childLoc.heading = Math.atan2(childLoc.latitude - oldLat, childLoc.longitude - oldLng) * 180 / Math.PI;
  childLoc.speed = Math.floor(Math.random() * 22) + 4; // km/h

  // Add to location histories
  db.locationHistories.unshift({
    id: `lh-${Date.now()}`,
    deviceId: childDevice.id,
    latitude: childLoc.latitude,
    longitude: childLoc.longitude,
    speed: childLoc.speed,
    timestamp: childLoc.timestamp
  });

  // Keep history size reasonable
  if (db.locationHistories.length > 50) {
    db.locationHistories.pop();
  }

  // 2. Simulate battery decay or charging
  if (childDevice.isCharging) {
    childDevice.batteryLevel = Math.min(100, childDevice.batteryLevel + 1);
    childDevice.batteryTemp = Math.max(30, childDevice.batteryTemp + 0.1);
  } else {
    childDevice.batteryLevel = Math.max(2, childDevice.batteryLevel - 0.5);
    childDevice.batteryTemp = Math.max(28, childDevice.batteryTemp - 0.1);
  }

  // Low battery notification check
  if (childDevice.batteryLevel <= 15 && childDevice.batteryLevel > 14) {
    const notifId = `n-low-${Date.now()}`;
    db.notifications.unshift({
      id: notifId,
      parentId: 'p-parent-1',
      childId: 'c-child-1',
      title: 'Battery Low Warning',
      message: `${db.children[0].name}'s battery has dropped to ${Math.floor(childDevice.batteryLevel)}%.`,
      type: 'battery_low',
      isRead: false,
      timestamp: new Date().toISOString()
    });
    logActivity('u-child-1', 'john@cms.com', 'child', 'BATTERY_ALERT', `Battery drop threshold triggered: ${childDevice.batteryLevel}%`);
  }

  // 3. Geofence Check (Haversine Formula)
  db.safetyZones.forEach(zone => {
    if (!zone.isActive) return;

    const distance = getDistanceMeters(childLoc.latitude, childLoc.longitude, zone.latitude, zone.longitude);
    const isInside = distance <= zone.radius;
    const previouslyInside = currentZoneState[zone.id] || false;

    if (isInside && !previouslyInside) {
      // ENTERED safety zone
      currentZoneState[zone.id] = true;
      db.notifications.unshift({
        id: `n-enter-${Date.now()}`,
        parentId: 'p-parent-1',
        childId: 'c-child-1',
        title: 'Safety Zone Entered',
        message: `${db.children[0].name} arrived safely at ${zone.name}.`,
        type: 'geofence_enter',
        isRead: false,
        timestamp: new Date().toISOString()
      });
      logActivity('u-child-1', 'john@cms.com', 'child', 'GEOFENCE_ENTER', `Child entered ${zone.name}. Distance to center: ${Math.round(distance)}m`);
    } else if (!isInside && previouslyInside) {
      // EXITED safety zone
      currentZoneState[zone.id] = false;
      db.notifications.unshift({
        id: `n-exit-${Date.now()}`,
        parentId: 'p-parent-1',
        childId: 'c-child-1',
        title: 'Safety Zone Exited',
        message: `${db.children[0].name} has left ${zone.name}.`,
        type: 'geofence_exit',
        isRead: false,
        timestamp: new Date().toISOString()
      });
      logActivity('u-child-1', 'john@cms.com', 'child', 'GEOFENCE_EXIT', `Child exited ${zone.name}.`);
    }
  });

  // Increment route indices
  routeIndex = (routeIndex + 1) % simulationRoute.length;
}

// Tick simulation every 4 seconds
setInterval(tickSimulation, 4000);

// ==========================================
// EXPRESS SERVER SETUP & ENDPOINTS
// ==========================================
const app = express();
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'cms-guard-super-secret-jwt-key';

// JWT Authentication Middleware (matches NestJS JwtAuthGuard)
function authenticateJwt(req: any, res: any, next: any) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied. Missing or malformed authentication token' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { sub: string; email: string; role: 'parent' | 'child' | 'admin' };
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role
    };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Access denied. Invalid or expired authentication token' });
  }
}

// Role-Based Access Control Middleware (matches NestJS RolesGuard)
function requireRoles(...roles: ('parent' | 'child' | 'admin')[]) {
  return (req: any, res: any, next: any) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized. User session context is required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        error: `Forbidden. Role "${req.user.role}" does not have sufficient permissions to access this resource` 
      });
    }
    next();
  };
}

// ------------------------------------------
// AUTH / LOGIN / LOGOUT API
// ------------------------------------------
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  if (!user || password !== 'password') {
    return res.status(401).json({ error: 'Invalid credentials. Use password: "password"' });
  }

  let profile = null;
  if (user.role === 'parent') {
    profile = db.parents.find(p => p.userId === user.id);
  } else if (user.role === 'child') {
    profile = db.children.find(c => c.userId === user.id);
  }

  logActivity(user.id, user.email, user.role, 'USER_LOGIN', `User successfully authenticated via login page.`);

  // Sign a real, high-fidelity cryptographically secure JWT (matching NestJS behavior)
  const token = jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '1d' }
  );

  res.json({
    token,
    user,
    profile
  });
});

// NestJS-equivalent mimic routes for active verification & demonstration
app.get('/api/secure/profile', authenticateJwt, (req: any, res) => {
  res.json({ user: req.user });
});

app.get('/api/secure/parent-dashboard', authenticateJwt, requireRoles('parent'), (req, res) => {
  res.json({
    status: 'success',
    message: 'Access granted: Parent portal custom Express guard verified successfully.'
  });
});

app.get('/api/secure/child-dashboard', authenticateJwt, requireRoles('child'), (req, res) => {
  res.json({
    status: 'success',
    message: 'Access granted: Child telemetry stream guard verified successfully.'
  });
});

app.get('/api/secure/admin-dashboard', authenticateJwt, requireRoles('admin'), (req, res) => {
  res.json({
    status: 'success',
    message: 'Access granted: Root database administration panel guard verified successfully.'
  });
});

app.post('/api/auth/signup', (req, res) => {
  const { email, password, name, phone, role } = req.body;
  if (!email || !password || !name || !role) {
    return res.status(400).json({ error: 'Missing required signup fields' });
  }

  const exists = db.users.some(u => u.email === email);
  if (exists) {
    return res.status(409).json({ error: 'Email address already exists' });
  }

  const newUserId = `u-${Date.now()}`;
  const newUser: User = {
    id: newUserId,
    email,
    role: role as any,
    createdAt: new Date().toISOString(),
    status: 'Active'
  };
  db.users.push(newUser);

  if (role === 'parent') {
    const newParentId = `p-${Date.now()}`;
    const newParent: Parent = {
      id: newParentId,
      userId: newUserId,
      name,
      phone: phone || '',
      subscriptionStatus: 'free',
      createdAt: new Date().toISOString()
    };
    db.parents.push(newParent);
    // Create default settings
    db.settings.push({
      id: `set-${Date.now()}`,
      parentId: newParentId,
      appBlockRules: [],
      screenTimeLimitMins: 120,
      geofenceAlertsEnabled: true,
      sosContacts: [name],
      createdAt: new Date().toISOString()
    });
  } else if (role === 'child') {
    const newChildId = `c-${Date.now()}`;
    const randCode = Math.floor(1000 + Math.random() * 9000);
    const newChild: Child = {
      id: newChildId,
      parentId: '', // Link after pairing
      userId: newUserId,
      name,
      deviceId: `d-${Date.now()}`,
      pairingCode: `CMS-${randCode}`,
      isPaired: false,
      createdAt: new Date().toISOString()
    };
    db.children.push(newChild);

    // Create default device
    db.devices.push({
      id: newChild.deviceId,
      childId: newChildId,
      model: 'Simulated Smartphone',
      osVersion: 'Android 14',
      batteryLevel: 100,
      isCharging: false,
      batteryHealth: 'Good',
      batteryTemp: 29.2,
      internetStatus: 'connected',
      wifiName: 'Wi-Fi Network',
      isOnline: true,
      lastUpdated: new Date().toISOString()
    });

    // Create default location
    db.locations.push({
      id: `l-${Date.now()}`,
      deviceId: newChild.deviceId,
      latitude: 37.7749,
      longitude: -122.4194,
      speed: 0,
      heading: 0,
      accuracy: 10,
      altitude: 30,
      timestamp: new Date().toISOString()
    });
  }

  logActivity(newUserId, email, role as any, 'USER_SIGNUP', `Created new ${role} account: ${name}`);

  res.status(201).json({
    message: 'User created successfully',
    user: newUser
  });
});

// ------------------------------------------
// 1. USERS REST API
// ------------------------------------------
app.get('/api/users', (req, res) => res.json(db.users));
app.get('/api/users/:id', (req, res) => {
  const u = db.users.find(x => x.id === req.params.id);
  u ? res.json(u) : res.status(404).json({ error: 'User not found' });
});
app.put('/api/users/:id/status', (req, res) => {
  const u = db.users.find(x => x.id === req.params.id);
  if (!u) return res.status(404).json({ error: 'User not found' });
  const { status } = req.body;
  if (status !== 'Active' && status !== 'Suspended') {
    return res.status(400).json({ error: 'Invalid status value. Must be Active or Suspended' });
  }
  u.status = status;
  logActivity(u.id, u.email, u.role, 'USER_STATUS_TOGGLE', `Administrator toggled status for user ${u.email} to ${status}.`);
  res.json(u);
});

// ------------------------------------------
// 2. PARENTS REST API
// ------------------------------------------
app.get('/api/parents', (req, res) => res.json(db.parents));
app.get('/api/parents/:id', (req, res) => {
  const p = db.parents.find(x => x.id === req.params.id);
  p ? res.json(p) : res.status(404).json({ error: 'Parent not found' });
});
app.put('/api/parents/:id', (req, res) => {
  const p = db.parents.find(x => x.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Parent not found' });
  Object.assign(p, req.body);
  logActivity(p.userId, 'parent@cms.com', 'parent', 'PARENT_UPDATE', 'Updated parent contact and profile.');
  res.json(p);
});

// ------------------------------------------
// 3. CHILDREN REST API & PAIRING
// ------------------------------------------
app.get('/api/children', (req, res) => res.json(db.children));
app.post('/api/children/pair', (req, res) => {
  const { parentId, pairingCode } = req.body;
  if (!parentId || !pairingCode) {
    return res.status(400).json({ error: 'Parent ID and Pairing Code are required' });
  }

  const child = db.children.find(c => c.pairingCode.toUpperCase() === pairingCode.toUpperCase());
  if (!child) {
    return res.status(404).json({ error: 'Invalid pairing code. Make sure child app generated code.' });
  }

  child.parentId = parentId;
  child.isPaired = true;

  logActivity(child.userId, child.name, 'child', 'DEVICE_PAIRING', `Successfully paired parent ${parentId} to child ${child.name}.`);

  res.json({ message: 'Pairing successful!', child });
});

app.get('/api/children/:id', (req, res) => {
  const c = db.children.find(x => x.id === req.params.id);
  c ? res.json(c) : res.status(404).json({ error: 'Child not found' });
});

// ------------------------------------------
// 4. DEVICES REST API & STATUS UPDATES
// ------------------------------------------
app.get('/api/devices', (req, res) => res.json(db.devices));
app.get('/api/devices/:id', (req, res) => {
  const d = db.devices.find(x => x.id === req.params.id);
  d ? res.json(d) : res.status(404).json({ error: 'Device not found' });
});
app.put('/api/devices/:id', (req, res) => {
  const d = db.devices.find(x => x.id === req.params.id);
  if (!d) return res.status(404).json({ error: 'Device not found' });
  Object.assign(d, req.body);
  d.lastUpdated = new Date().toISOString();
  res.json(d);
});

// ------------------------------------------
// 5. LOCATIONS REST API
// ------------------------------------------
app.get('/api/locations', (req, res) => res.json(db.locations));
app.get('/api/locations/device/:deviceId', (req, res) => {
  const loc = db.locations.find(x => x.deviceId === req.params.deviceId);
  loc ? res.json(loc) : res.status(404).json({ error: 'Location not found for device' });
});
app.post('/api/locations', (req, res) => {
  const { deviceId, latitude, longitude, speed, heading, accuracy, altitude } = req.body;
  if (!deviceId || latitude === undefined || longitude === undefined) {
    return res.status(400).json({ error: 'Device ID, latitude, and longitude are required' });
  }

  // Update current Location
  let loc = db.locations.find(x => x.deviceId === deviceId);
  const nowStr = new Date().toISOString();
  if (loc) {
    loc.latitude = latitude;
    loc.longitude = longitude;
    loc.speed = speed || 0;
    loc.heading = heading || 0;
    loc.accuracy = accuracy || 10;
    loc.altitude = altitude || 0;
    loc.timestamp = nowStr;
  } else {
    loc = {
      id: `l-${Date.now()}`,
      deviceId,
      latitude,
      longitude,
      speed: speed || 0,
      heading: heading || 0,
      accuracy: accuracy || 10,
      altitude: altitude || 0,
      timestamp: nowStr
    };
    db.locations.push(loc);
  }

  // Push into History
  db.locationHistories.unshift({
    id: `lh-${Date.now()}`,
    deviceId,
    latitude,
    longitude,
    speed: speed || 0,
    timestamp: nowStr
  });

  if (db.locationHistories.length > 50) {
    db.locationHistories.pop();
  }

  res.json(loc);
});

// ------------------------------------------
// 6. LOCATION HISTORY REST API
// ------------------------------------------
app.get('/api/location-history', (req, res) => {
  const { deviceId } = req.query;
  if (deviceId) {
    const list = db.locationHistories.filter(x => x.deviceId === deviceId);
    return res.json(list);
  }
  res.json(db.locationHistories);
});

// ------------------------------------------
// 7. SAFETY ZONES REST API (GEOFENCES)
// ------------------------------------------
app.get('/api/safety-zones', (req, res) => res.json(db.safetyZones));
app.post('/api/safety-zones', (req, res) => {
  const { parentId, name, type, latitude, longitude, radius } = req.body;
  if (!parentId || !name || !type || latitude === undefined || longitude === undefined || !radius) {
    return res.status(400).json({ error: 'Missing required geofence fields' });
  }

  const newZone: SafetyZone = {
    id: `z-${Date.now()}`,
    parentId,
    name,
    type,
    latitude,
    longitude,
    radius,
    isActive: true,
    createdAt: new Date().toISOString()
  };
  db.safetyZones.push(newZone);
  logActivity('u-parent-1', 'parent@cms.com', 'parent', 'GEOFENCE_CREATE', `Created geofence: ${name} (${type})`);
  res.status(201).json(newZone);
});
app.delete('/api/safety-zones/:id', (req, res) => {
  const idx = db.safetyZones.findIndex(x => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Safety zone not found' });
  const name = db.safetyZones[idx].name;
  db.safetyZones.splice(idx, 1);
  logActivity('u-parent-1', 'parent@cms.com', 'parent', 'GEOFENCE_DELETE', `Deleted geofence: ${name}`);
  res.status(204).send();
});

// ------------------------------------------
// 8. NOTIFICATIONS REST API
// ------------------------------------------
app.get('/api/notifications', (req, res) => res.json(db.notifications));
app.put('/api/notifications/read-all', (req, res) => {
  db.notifications.forEach(n => n.isRead = true);
  res.json({ message: 'All notifications marked as read' });
});
app.put('/api/notifications/:id/read', (req, res) => {
  const notif = db.notifications.find(x => x.id === req.params.id);
  if (!notif) return res.status(404).json({ error: 'Notification not found' });
  notif.isRead = true;
  res.json(notif);
});

// ------------------------------------------
// 9. REPORTS REST API
// ------------------------------------------
app.get('/api/reports', (req, res) => res.json(db.reports));
app.get('/api/reports/child/:childId', (req, res) => {
  const list = db.reports.filter(x => x.childId === req.params.childId);
  res.json(list);
});

// ------------------------------------------
// 10. SUBSCRIPTIONS REST API
// ------------------------------------------
app.get('/api/subscriptions', (req, res) => res.json(db.subscriptions));
app.post('/api/subscriptions/upgrade', (req, res) => {
  const { parentId, planName } = req.body;
  if (!parentId || !planName) return res.status(400).json({ error: 'Missing plan name or parent ID' });

  const parent = db.parents.find(p => p.id === parentId);
  if (!parent) return res.status(404).json({ error: 'Parent profile not found' });

  // Update parent sub status
  parent.subscriptionStatus = 'premium';

  // Create new Subscription
  const price = planName.includes('Annual') ? 99.99 : 9.99;
  const newSub: Subscription = {
    id: `sub-${Date.now()}`,
    parentId,
    planName,
    status: 'active',
    price,
    currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date().toISOString()
  };
  db.subscriptions.push(newSub);

  // Generate Payment
  db.payments.push({
    id: `pay-${Date.now()}`,
    parentId,
    subscriptionId: newSub.id,
    amount: price,
    status: 'succeeded',
    transactionId: `tx_${Math.random().toString(36).substr(2, 9)}`,
    createdAt: new Date().toISOString()
  });

  logActivity(parent.userId, parent.name, 'parent', 'BILLING_UPGRADE', `Upgraded to subscription: ${planName}`);

  res.json({ message: 'Successfully upgraded subscription!', subscription: newSub });
});

// ------------------------------------------
// 11. PAYMENTS REST API
// ------------------------------------------
app.get('/api/payments', (req, res) => res.json(db.payments));

// ------------------------------------------
// 12. SETTINGS REST API
// ------------------------------------------
app.get('/api/settings', (req, res) => res.json(db.settings));
app.get('/api/settings/parent/:parentId', (req, res) => {
  const set = db.settings.find(x => x.parentId === req.params.parentId);
  set ? res.json(set) : res.status(404).json({ error: 'Settings not found' });
});
app.put('/api/settings/:id', (req, res) => {
  const set = db.settings.find(x => x.id === req.params.id);
  if (!set) return res.status(404).json({ error: 'Settings not found' });
  Object.assign(set, req.body);
  logActivity('u-parent-1', 'parent@cms.com', 'parent', 'SETTINGS_UPDATE', 'Updated parental restrictions and app limits.');
  res.json(set);
});

// ------------------------------------------
// 13. ACTIVITY LOGS REST API
// ------------------------------------------
app.get('/api/activity-logs', (req, res) => res.json(db.activityLogs));

// ------------------------------------------
// SIMULATOR CONTROL ENDPOINT & SOS TRIGGER
// ------------------------------------------
app.post('/api/simulation/toggle', (req, res) => {
  simulationActive = !simulationActive;
  res.json({ active: simulationActive });
});

app.post('/api/sos/trigger', (req, res) => {
  const { childId } = req.body;
  if (!childId) return res.status(400).json({ error: 'Child ID is required' });

  const child = db.children.find(c => c.id === childId);
  if (!child) return res.status(404).json({ error: 'Child not found' });

  // Get current device & coordinates
  const device = db.devices.find(d => d.childId === childId);
  const location = db.locations.find(l => l.deviceId === device?.id);

  const lat = location?.latitude || 37.7749;
  const lng = location?.longitude || -122.4194;

  // Insert SOS Notification
  const sosNotif: Notification = {
    id: `sos-${Date.now()}`,
    parentId: child.parentId,
    childId: child.id,
    title: '🚨 CRITICAL SOS ALERT 🚨',
    message: `${child.name} pressed the SOS emergency button! Live coordinates: [${lat.toFixed(5)}, ${lng.toFixed(5)}]. Speed: ${location?.speed || 0} km/h`,
    type: 'sos',
    isRead: false,
    timestamp: new Date().toISOString()
  };
  db.notifications.unshift(sosNotif);

  logActivity(child.userId, child.name, 'child', 'SOS_TRIGGERED', `EMERGENCY ALERT: Child activated panic button at [${lat}, ${lng}].`);

  res.json({ message: 'SOS broadcasted to parent dashboard!', notification: sosNotif });
});

// Start listening & mount Vite as development middleware
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
