// =========================================================
// CRUD MODULE — Data Mahasiswa
// NIM dipakai sebagai Document ID di Firestore (unik per mahasiswa).
// =========================================================

let editingId = null; // NIM yang sedang diedit (null = mode tambah baru)

function initCrud() {
  const form = document.getElementById("data-form");
  if (!form) return;

  form.addEventListener("submit", handleFormSubmit);
  document.getElementById("cancel-edit-btn").addEventListener("click", resetForm);

  listenToData();
}

function getFormValues() {
  return {
    nim: document.getElementById("field-nim").value.trim(),
    nama: document.getElementById("field-nama").value.trim(),
    prodi: document.getElementById("field-prodi").value.trim(),
    semester: document.getElementById("field-semester").value.trim(),
    email: document.getElementById("field-email").value.trim(),
    hp: document.getElementById("field-hp").value.trim(),
  };
}

// --- Tambah / Edit data ---
async function handleFormSubmit(e) {
  e.preventDefault();
  const values = getFormValues();

  if (!values.nim || !values.nama) return;

  try {
    const docId = editingId || values.nim;
    const payload = {
      nim: values.nim,
      nama: values.nama,
      prodi: values.prodi,
      semester: values.semester,
      email: values.email,
      hp: values.hp,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
    };
    if (!editingId) {
      payload.createdAt = firebase.firestore.FieldValue.serverTimestamp();
    }

    const wasEditing = Boolean(editingId);
    await db.collection(DATA_COLLECTION).doc(docId).set(payload, { merge: true });
    resetForm();
    triggerAutoBackup(wasEditing ? "edit data" : "tambah data");
  } catch (err) {
    console.error("Gagal menyimpan data mahasiswa:", err);
    alert("Gagal menyimpan data. Cek console untuk detail.");
  }
}

// --- Realtime listener untuk menampilkan data di tabel ---
function listenToData() {
  const tbody = document.getElementById("data-table-body");
  const emptyState = document.getElementById("empty-state");
  const statTotal = document.getElementById("stat-total");

  db.collection(DATA_COLLECTION)
    .orderBy("createdAt", "desc")
    .onSnapshot(
      (snapshot) => {
        tbody.innerHTML = "";
        if (statTotal) statTotal.textContent = snapshot.size;

        if (snapshot.empty) {
          emptyState.style.display = "flex";
          return;
        }
        emptyState.style.display = "none";

        snapshot.forEach((docSnap) => {
          const d = docSnap.data();
          const tr = document.createElement("tr");
          tr.innerHTML = `
            <td><span class="nim-badge">${escapeHtml(d.nim || docSnap.id)}</span></td>
            <td>
              <div class="student-name">${escapeHtml(d.nama || "")}</div>
              <div class="student-meta">${escapeHtml(d.prodi || "-")}</div>
            </td>
            <td>${d.semester ? `<span class="sem-chip">Semester ${escapeHtml(d.semester)}</span>` : "-"}</td>
            <td>
              <div class="student-meta">${escapeHtml(d.email || "-")}</div>
              <div class="student-meta">${escapeHtml(d.hp || "-")}</div>
            </td>
            <td class="row-actions"></td>
          `;

          const actionsCell = tr.querySelector(".row-actions");
          const editBtn = document.createElement("button");
          editBtn.className = "btn-small";
          editBtn.textContent = "Edit";
          editBtn.addEventListener("click", () => startEdit(docSnap.id, d));

          const deleteBtn = document.createElement("button");
          deleteBtn.className = "btn-small btn-danger";
          deleteBtn.textContent = "Hapus";
          deleteBtn.addEventListener("click", () => deleteData(docSnap.id));

          actionsCell.appendChild(editBtn);
          actionsCell.appendChild(deleteBtn);

          tbody.appendChild(tr);
        });
      },
      (err) => {
        console.error("Gagal memuat data mahasiswa:", err);
      }
    );
}

// --- Mulai mode edit ---
function startEdit(id, data) {
  editingId = id;
  document.getElementById("field-nim").value = data.nim || id;
  document.getElementById("field-nim").disabled = true; // NIM adalah ID dokumen, tidak boleh diubah saat edit
  document.getElementById("field-nama").value = data.nama || "";
  document.getElementById("field-prodi").value = data.prodi || "";
  document.getElementById("field-semester").value = data.semester || "";
  document.getElementById("field-email").value = data.email || "";
  document.getElementById("field-hp").value = data.hp || "";

  document.getElementById("form-title").textContent = "Edit Data Mahasiswa";
  document.getElementById("submit-btn").textContent = "Simpan Perubahan";
  document.getElementById("cancel-edit-btn").style.display = "inline-block";
  document.getElementById("data-form").scrollIntoView({ behavior: "smooth", block: "start" });
}

// --- Reset form ke mode tambah baru ---
function resetForm() {
  editingId = null;
  document.getElementById("data-form").reset();
  document.getElementById("field-nim").disabled = false;
  document.getElementById("form-title").textContent = "Tambah Mahasiswa";
  document.getElementById("submit-btn").textContent = "Tambah Mahasiswa";
  document.getElementById("cancel-edit-btn").style.display = "none";
}

// --- Hapus satu data ---
async function deleteData(id) {
  if (!confirm("Yakin ingin menghapus data mahasiswa ini?")) return;
  try {
    await db.collection(DATA_COLLECTION).doc(id).delete();
    triggerAutoBackup("hapus data");
  } catch (err) {
    console.error("Gagal menghapus data:", err);
    alert("Gagal menghapus data.");
  }
}

// --- Utilitas kecil untuk mencegah XSS saat render ke tabel ---
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}
