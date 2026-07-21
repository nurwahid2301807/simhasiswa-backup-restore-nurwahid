// =========================================================
// AUTH MODULE
// Menangani login, logout, dan proteksi halaman (auth guard)
// =========================================================

// --- LOGIN (dipakai di index.html) ---
function initLoginForm() {
  const form = document.getElementById("login-form");
  const errorBox = document.getElementById("login-error");
  const submitBtn = document.getElementById("login-submit");
  const card = document.getElementById("auth-card");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorBox.textContent = "";
    setLoginLoading(submitBtn, true);

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    try {
      const cred = await auth.signInWithEmailAndPassword(email, password);
      const isAdmin = await checkIsAdmin(cred.user.uid);

      if (!isAdmin) {
        errorBox.textContent = "Akun ini tidak memiliki akses admin.";
        await auth.signOut();
        setLoginLoading(submitBtn, false);
        shakeCard(card);
        return;
      }

      window.location.href = "dashboard.html";
    } catch (err) {
      errorBox.textContent = "Login gagal: " + mapAuthError(err.code);
      setLoginLoading(submitBtn, false);
      shakeCard(card);
    }
  });
}

// --- Toggle tombol jadi state loading (spinner) saat proses login ---
function setLoginLoading(btn, isLoading) {
  if (!btn) return;
  btn.disabled = isLoading;
  btn.classList.toggle("is-loading", isLoading);
}

// --- Animasi getar singkat pada kartu login saat gagal ---
function shakeCard(card) {
  if (!card) return;
  card.classList.remove("shake");
  // Trigger reflow supaya animasi bisa diulang walau class sama
  void card.offsetWidth;
  card.classList.add("shake");
}

// --- Toggle tampil/sembunyikan kata sandi ---
function initPasswordToggle() {
  const toggleBtn = document.getElementById("toggle-password");
  const passwordInput = document.getElementById("password");
  const eyeOpen = document.getElementById("eye-open");
  const eyeClosed = document.getElementById("eye-closed");
  if (!toggleBtn || !passwordInput) return;

  toggleBtn.addEventListener("click", () => {
    const isVisible = passwordInput.type === "text";
    passwordInput.type = isVisible ? "password" : "text";
    eyeOpen.style.display = isVisible ? "block" : "none";
    eyeClosed.style.display = isVisible ? "none" : "block";
    toggleBtn.setAttribute("aria-label", isVisible ? "Tampilkan kata sandi" : "Sembunyikan kata sandi");
  });
}

// --- Cek apakah UID terdaftar sebagai admin di collection 'admins' ---
async function checkIsAdmin(uid) {
  try {
    const doc = await db.collection(ADMIN_COLLECTION).doc(uid).get();
    return doc.exists;
  } catch (err) {
    console.error("Gagal memeriksa status admin:", err);
    return false;
  }
}

// --- AUTH GUARD (dipakai di dashboard.html) ---
// Redirect ke halaman login jika belum login / bukan admin
function protectDashboard() {
  auth.onAuthStateChanged(async (user) => {
    if (!user) {
      window.location.href = "index.html";
      return;
    }
    const isAdmin = await checkIsAdmin(user.uid);
    if (!isAdmin) {
      alert("Akun ini tidak memiliki akses admin.");
      await auth.signOut();
      window.location.href = "index.html";
      return;
    }
    const emailLabel = document.getElementById("admin-email");
    if (emailLabel) emailLabel.textContent = user.email;
  });
}

// --- LOGOUT ---
function initLogoutButton() {
  const btn = document.getElementById("logout-btn");
  if (!btn) return;
  btn.addEventListener("click", async () => {
    await auth.signOut();
    window.location.href = "index.html";
  });
}

function mapAuthError(code) {
  const map = {
    "auth/invalid-email": "Format email tidak valid.",
    "auth/user-not-found": "Akun tidak ditemukan.",
    "auth/wrong-password": "Password salah.",
    "auth/invalid-credential": "Email atau password salah.",
    "auth/too-many-requests": "Terlalu banyak percobaan. Coba lagi nanti.",
  };
  return map[code] || "Terjadi kesalahan. Coba lagi.";
}
