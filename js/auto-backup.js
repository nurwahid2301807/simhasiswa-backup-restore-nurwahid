// =========================================================
// AUTO-BACKUP MODULE
// Setiap kali data mahasiswa berubah (tambah/edit/hapus),
// sistem otomatis menyimpan snapshot seluruh data ke
// collection 'backups' di Firestore — tanpa perlu klik apapun.
//
// Admin bisa melihat riwayat snapshot dan memilih salah satu
// titik waktu untuk di-restore kembali ke collection utama.
//
// Catatan desain: hanya MAX_SNAPSHOTS terbaru yang disimpan,
// snapshot terlama otomatis dihapus supaya database tidak
// membengkak.
// =========================================================

const BACKUP_COLLECTION = "backups";
const MAX_SNAPSHOTS = 15;

// --- Dipanggil dari crud.js & backup-restore.js setiap ada perubahan data ---
async function triggerAutoBackup(reason) {
  try {
    const documents = await buildDocumentsArrayFromCollection();

    await db.collection(BACKUP_COLLECTION).add({
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
      reason: reason || "perubahan data",
      totalDocuments: documents.length,
      documents,
    });

    await pruneOldSnapshots();
  } catch (err) {
    // Auto-backup gagal tidak boleh menggagalkan aksi utama (tambah/edit/hapus),
    // cukup dicatat di console supaya tidak mengganggu pengalaman admin.
    console.error("Auto-backup gagal:", err);
  }
}

// --- Hapus snapshot terlama jika sudah melebihi batas ---
async function pruneOldSnapshots() {
  const snapshot = await db
    .collection(BACKUP_COLLECTION)
    .orderBy("createdAt", "desc")
    .get();

  if (snapshot.size <= MAX_SNAPSHOTS) return;

  const toDelete = snapshot.docs.slice(MAX_SNAPSHOTS);
  const batch = db.batch();
  toDelete.forEach((docSnap) => batch.delete(docSnap.ref));
  await batch.commit();
}

// --- Tampilkan riwayat snapshot secara realtime di dashboard ---
function initAutoBackupHistory() {
  const listEl = document.getElementById("backup-history-list");
  const emptyEl = document.getElementById("backup-history-empty");
  const statSnapshots = document.getElementById("stat-snapshots");
  if (!listEl) return;

  db.collection(BACKUP_COLLECTION)
    .orderBy("createdAt", "desc")
    .limit(MAX_SNAPSHOTS)
    .onSnapshot(
      (snapshot) => {
        listEl.innerHTML = "";
        if (statSnapshots) statSnapshots.textContent = snapshot.size;

        if (snapshot.empty) {
          emptyEl.style.display = "flex";
          return;
        }
        emptyEl.style.display = "none";

        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const time = d.createdAt && d.createdAt.toDate ? d.createdAt.toDate() : null;
          const timeLabel = time ? time.toLocaleString("id-ID") : "Baru saja";

          const row = document.createElement("div");
          row.className = "backup-history-row";
          row.innerHTML = `
            <div>
              <div class="bh-time">${timeLabel}</div>
              <div class="bh-meta">${d.totalDocuments} data — dipicu oleh: ${escapeHtml(d.reason || "-")}</div>
            </div>
          `;

          const restoreBtn = document.createElement("button");
          restoreBtn.className = "btn-small";
          restoreBtn.textContent = "Restore ke titik ini";
          restoreBtn.addEventListener("click", () => restoreFromSnapshot(docSnap.id, d, restoreBtn));

          row.appendChild(restoreBtn);
          listEl.appendChild(row);
        });
      },
      (err) => {
        console.error("Gagal memuat riwayat backup:", err);
      }
    );
}

// --- Restore dari salah satu snapshot di riwayat ---
async function restoreFromSnapshot(snapshotId, snapshotData, btn) {
  const statusBox = document.getElementById("backup-status");

  if (
    !confirm(
      "Restore akan menimpa data saat ini dengan snapshot yang dipilih. Lanjutkan?"
    )
  )
    return;

  const originalLabel = btn ? btn.textContent : "";
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Memproses...";
  }

  setStatus(statusBox, "Memproses restore dari riwayat snapshot...", "info");
  try {
    const restoredCount = await restoreDocumentsArray(snapshotData.documents);
    setStatus(
      statusBox,
      `Restore dari snapshot berhasil. ${restoredCount} dokumen dipulihkan.`,
      "success"
    );
  } catch (err) {
    console.error("Restore dari snapshot gagal:", err);
    setStatus(statusBox, "Restore dari snapshot gagal: " + err.message, "error");
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = originalLabel;
    }
  }
}
