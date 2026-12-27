import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { initializeApp } from "firebase/app";

const firebaseApp = initializeApp({
  apiKey: process.env.API_KEY,
  authDomain: process.env.AUTH_DOMAIN,
  projectId: process.env.PROJECT_ID,
  storageBucket: process.env.STORAGE_BUCKET,
  messagingSenderId: process.env.MESSAGING_SENDER_ID,
  appId: process.env.APP_ID,
  measurementId: process.env.MEASUREMENT_ID,
});

export const db = getFirestore(firebaseApp);

const emulatorPort = process.env.MAGLIT_FIRESTORE_EMULATOR_PORT;
if (emulatorPort) {
  const port = Number(emulatorPort);
  if (!firebaseApp.options.projectId?.startsWith("demo-") ||
      !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("The Firestore emulator requires a demo project and a local port");
  }
  connectFirestoreEmulator(db, "127.0.0.1", port);
}
