const admin = require('firebase-admin');

let firebaseAdminApp = null;
let isFirebaseConfigured = false;

const serviceAccountVar = process.env.FIREBASE_SERVICE_ACCOUNT;

if (serviceAccountVar) {
  try {
    let serviceAccount;
    if (serviceAccountVar.trim().startsWith('{')) {
      serviceAccount = JSON.parse(serviceAccountVar);
    } else {
      // Treat as file path
      const path = require('path');
      const resolvedPath = path.isAbsolute(serviceAccountVar)
        ? serviceAccountVar
        : path.resolve(process.cwd(), serviceAccountVar);
      serviceAccount = require(resolvedPath);
    }

    firebaseAdminApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    isFirebaseConfigured = true;
    console.log('Firebase Admin SDK initialized successfully.');
  } catch (error) {
    console.warn('Failed to initialize Firebase Admin SDK. Falling back to Twilio only:', error.message);
  }
} else {
  console.log('FIREBASE_SERVICE_ACCOUNT environment variable is not set. Running in Twilio-only/Mock mode.');
}

const jwt = require('jsonwebtoken');

const verifyFirebaseIdToken = async (idToken) => {
  if (!isFirebaseConfigured) {
    if (process.env.NODE_ENV === 'development') {
      console.warn('Firebase Admin is not configured. Decoding ID Token without signature verification in development mode.');
      const decoded = jwt.decode(idToken);
      if (!decoded) {
        throw new Error('Invalid token format');
      }
      return decoded;
    }
    throw new Error('Firebase Auth is not configured on this server.');
  }
  return await admin.auth().verifyIdToken(idToken);
};

module.exports = {
  admin,
  firebaseAdminApp,
  isFirebaseConfigured,
  verifyFirebaseIdToken,
};
