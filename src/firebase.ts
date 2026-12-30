import { initializeApp, getApps } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getDatabase } from "firebase/database";
import { getAnalytics, isSupported } from "firebase/analytics";

// Cấu hình Firebase chính thức từ dự án của bạn (chess-legacy-d9ab0)
export const firebaseConfig = {
  apiKey: "AIzaSyBnsrUV215HhCStpHOpSf_HiIM0aJdjknE",
  authDomain: "chess-legacy-d9ab0.firebaseapp.com",
  projectId: "chess-legacy-d9ab0",
  storageBucket: "chess-legacy-d9ab0.firebasestorage.app",
  messagingSenderId: "771762493206",
  appId: "1:771762493206:web:c530f077d1782427182237",
  measurementId: "G-SZKTESRL77",
  databaseURL: "https://chess-legacy-d9ab0-default-rtdb.asia-southeast1.firebasedatabase.app"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

// Khởi tạo các dịch vụ Firebase: Auth, Cloud Firestore và Realtime Database
export const auth = getAuth(app);
export const db = getFirestore(app);
export const rtdb = getDatabase(
  app,
  "https://chess-legacy-d9ab0-default-rtdb.asia-southeast1.firebasedatabase.app"
);

// Khởi tạo Analytics an toàn trong môi trường trình duyệt
if (typeof window !== "undefined") {
  isSupported()
    .then((supported) => {
      if (supported) {
        getAnalytics(app);
      }
    })
    .catch(() => {});
}
