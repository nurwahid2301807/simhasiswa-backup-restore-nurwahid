// =========================================================
// BACKUP & RESTORE MODULE
// Backup: mengekspor seluruh dokumen di collection 'data'
//         menjadi file JSON yang diunduh ke perangkat admin.
// Restore: membaca file JSON hasil backup dan menuliskannya
//          kembali ke Firestore (menimpa berdasarkan ID dokumen).
// =========================================================

function initBackupRestore() {
  const backupBtn = document.getElementById("backup-btn");
  const restoreInput = document.getElementById("restore-file-input");
  const restoreBtn = document.getElementById("restore-btn");
  const clearBtn = document.getElementById("clear-data-btn");
  const statusBox = document.getElementById("backup-status");
  const filePickerLabel = document.getElementById("file-picker-label");

  if (backupBtn) backupBtn.addEventListener("click", () => runBackup(statusBox, backupBtn));
  if (restoreBtn)
    restoreBtn.addEventListener("click", () => runRestore(restoreInput, statusBox, restoreBtn));
  if (clearBtn) clearBtn.addEventListener("click", () => runClearAll(statusBox, clearBtn));

  if (restoreInput && filePickerLabel) {
    restoreInput.addEventListener("change", () => {
      filePickerLabel.textContent = restoreInput.files[0]
        ? restoreInput.files[0].name
        : "Pilih file backup (.json)";
    });
  }
}

// --- Toggle state loading pada sebuah tombol (spinner + disable) ---
function setBtnLoading(btn, isLoading) {
  if (!btn) return;
  btn.disabled = isLoading;
  btn.classList.toggle("is-loading", isLoading);
}

// --- BACKUP ---
async function runBackup(statusBox, btn) {
  setStatus(statusBox, "Membuat backup...", "info");
  setBtnLoading(btn, true);
  try {
    const documents = await buildDocumentsArrayFromCollection();

    const backupPayload = {
      meta: {
        exportedAt: new Date().toISOString(),
        collection: DATA_COLLECTION,
        totalDocuments: documents.length,
      },
      documents,
    };

    const blob = new Blob([JSON.stringify(backupPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    a.href = url;
    a.download = `backup_${timestamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    setStatus(
      statusBox,
      `Backup berhasil dibuat (${documents.length} dokumen). File terunduh otomatis.`,
      "success"
    );
  } catch (err) {
    console.error("Backup gagal:", err);
    setStatus(statusBox, "Backup gagal. Cek console untuk detail.", "error");
  } finally {
    setBtnLoading(btn, false);
  }
}

// --- Ambil seluruh dokumen di collection utama, dalam format {id, fields} ---
// Dipakai baik oleh backup manual (export ke file) maupun auto-backup (simpan ke Firestore).
async function buildDocumentsArrayFromCollection() {
  const snapshot = await db.collection(DATA_COLLECTION).get();
  const documents = [];

  snapshot.forEach((docSnap) => {
    const data = docSnap.data();
    // Konversi Firestore Timestamp ke ISO string agar valid saat di-JSON-kan
    const cleaned = {};
    Object.keys(data).forEach((key) => {
      const val = data[key];
      cleaned[key] =
        val && typeof val.toDate === "function" ? val.toDate().toISOString() : val;
    });
    documents.push({ id: docSnap.id, fields: cleaned });
  });

  return documents;
}

// --- RESTORE (dari file JSON) ---
async function runRestore(fileInput, statusBox, btn) {
  const file = fileInput.files[0];
  if (!file) {
    setStatus(statusBox, "Pilih file backup (.json) terlebih dahulu.", "error");
    return;
  }

  if (!confirm("Restore akan menimpa data dengan ID yang sama. Lanjutkan?")) return;

  setStatus(statusBox, "Memproses restore...", "info");
  setBtnLoading(btn, true);

  try {
    const text = await file.text();
    const payload = JSON.parse(text);

    if (!payload.documents || !Array.isArray(payload.documents)) {
      throw new Error("Format file backup tidak valid.");
    }

    const restoredCount = await restoreDocumentsArray(payload.documents);
    setStatus(statusBox, `Restore berhasil. ${restoredCount} dokumen dipulihkan.`, "success");
    fileInput.value = "";
    const filePickerLabel = document.getElementById("file-picker-label");
    if (filePickerLabel) filePickerLabel.textContent = "Pilih file backup (.json)";
  } catch (err) {
    console.error("Restore gagal:", err);
    setStatus(statusBox, "Restore gagal: " + err.message, "error");
  } finally {
    setBtnLoading(btn, false);
  }
}

// --- Fungsi inti restore: menulis ulang array dokumen ke Firestore ---
// Dipakai baik oleh restore dari file JSON maupun restore dari riwayat snapshot otomatis.
async function restoreDocumentsArray(documentsArray) {
  // Firestore batch write maksimal 500 operasi per batch
  const chunks = chunkArray(documentsArray, 400);
  let restoredCount = 0;

  for (const chunk of chunks) {
    const batch = db.batch();
    chunk.forEach((item) => {
      const ref = db.collection(DATA_COLLECTION).doc(item.id);
      batch.set(ref, item.fields, { merge: false });
      restoredCount++;
    });
    await batch.commit();
  }
  return restoredCount;
}

// --- Simulasi kehilangan data (untuk skenario pengujian) ---
async function runClearAll(statusBox, btn) {
  if (
    !confirm(
      "Ini akan MENGHAPUS SEMUA data di database (untuk simulasi skenario kehilangan data). Lanjutkan?"
    )
  )
    return;

  setStatus(statusBox, "Menghapus semua data...", "info");
  setBtnLoading(btn, true);
  try {
    await triggerAutoBackup("sebelum hapus semua data");
    const snapshot = await db.collection(DATA_COLLECTION).get();
    const chunks = chunkArray(snapshot.docs, 400);

    for (const chunk of chunks) {
      const batch = db.batch();
      chunk.forEach((docSnap) => batch.delete(docSnap.ref));
      await batch.commit();
    }

    setStatus(statusBox, "Semua data telah dihapus (simulasi data loss).", "success");
  } catch (err) {
    console.error("Gagal menghapus data:", err);
    setStatus(statusBox, "Gagal menghapus data.", "error");
  } finally {
    setBtnLoading(btn, false);
  }
}

function chunkArray(arr, size) {
  const result = [];
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size));
  }
  return result;
}

function setStatus(box, message, type) {
  if (!box) return;
  box.textContent = message;
  box.className = "status-box status-" + type;
}
