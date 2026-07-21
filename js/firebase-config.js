// =========================================================
// KONFIGURASI FIREBASE
// =========================================================
// Ganti nilai di bawah ini dengan konfigurasi project Firebase-mu.
// Cara mendapatkan:
// 1. Buka https://console.firebase.google.com
// 2. Buat project baru (atau pilih project yang sudah ada)
// 3. Klik ikon gerigi (Project Settings) > scroll ke "Your apps"
// 4. Klik "</>" (Web app), daftarkan app, lalu salin config di bawah ini
// =========================================================

const firebaseConfig = {
  apiKey: "AIzaSyBTMxw_ROBFZ3DCgFDPQGgd9mXwp3tmW2E",
  authDomain: "keamanan-95fc4.firebaseapp.com",
  projectId: "keamanan-95fc4",
  storageBucket: "keamanan-95fc4.firebasestorage.app",
  messagingSenderId: "231579103208",
  appId: "1:231579103208:web:f3aba51535c4985ee63e5d"
};

// Inisialisasi Firebase (menggunakan Firebase SDK v10 - modular, via CDN compat build)
firebase.initializeApp(firebaseConfig);

// Referensi service yang dipakai di seluruh app
const auth = firebase.auth();
const db = firebase.firestore();

// Nama collection utama tempat data aplikasi disimpan
const DATA_COLLECTION = "data";
// Collection untuk menandai siapa saja yang berstatus admin
const ADMIN_COLLECTION = "admins";
