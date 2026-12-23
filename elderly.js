import { db, getAnonymousUser } from "./firebase.js";

import {
    collection,
    addDoc,
    getDocs,
    deleteDoc,
    updateDoc,
    doc,
    serverTimestamp,
    query,
    where
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const elderlyForm = document.getElementById("elderlyForm");
const elderlyList = document.getElementById("elderlyList");
const saveButton = document.getElementById("saveButton");
const formMessage = document.getElementById("formMessage");

let currentUser = null;
let authPending = null;
let loadGeneration = 0;
let saving = false;
const listStatus = document.getElementById("listStatus");
const reloadButton = document.getElementById("reloadElderly");

function withDeadline(promise, ms, code) {
    let timer;
    return Promise.race([promise, new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error(code), {code})), ms);
    })]).finally(() => clearTimeout(timer));
}

async function ensureUser() {
    if (currentUser) return currentUser;
    if (!authPending) {
        authPending = getAnonymousUser().then(user => {
            currentUser = user;
            if(FG.current() && FG.current().owner !== user.uid) FG.clear();
            return user;
        }).finally(() => { authPending = null; });
    }
    return withDeadline(authPending, 12000, "auth-timeout");
}

function errorText(error) {
    const code = String(error?.code || "");
    if (code.includes("permission-denied")) return "Firebase ไม่อนุญาตให้อ่านหรือบันทึกข้อมูล กรุณาติดต่อผู้ดูแลระบบ";
    if (code.includes("auth/")) return "ไม่สามารถยืนยันตัวตนกับ Firebase ได้ กรุณาลองเปิดเว็บใหม่";
    if (code.includes("timeout") || code.includes("unavailable")) return "การเชื่อมต่อ Firebase ใช้เวลานาน กรุณาตรวจอินเทอร์เน็ตและลองโหลดอีกครั้ง";
    return "ไม่สามารถเชื่อมต่อฐานข้อมูลได้ กรุณาลองอีกครั้ง";
}

reloadButton.addEventListener("click", () => loadElderly());

elderlyForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    if (saving) return;
    const consentStore = document.getElementById("consentStore").checked;
    const disclosure = document.querySelector('input[name="consentDisclosure"]:checked')?.value;
    if (!consentStore || !["yes","no"].includes(disclosure)) {
        showMessage("กรุณาอ่านและเลือกความยินยอมก่อนบันทึก", "error");
        return;
    }

    const name = document.getElementById("name").value.trim();
    const age = Number(document.getElementById("age").value);
    const gender = document.getElementById("gender").value;
    const emergencyPhone = document.getElementById("emergencyPhone").value.trim();
const caregiverRelation = document.getElementById("caregiverRelation").value;

    const diseases = Array.from(
        document.querySelectorAll('input[name="disease"]:checked')
    ).map(input => input.value);

    const otherChecked = document.getElementById("otherDisease")?.checked;
    const otherText = document.getElementById("otherDiseaseText")?.value.trim();
    if (otherChecked && otherText) diseases.push(otherText);

    if (!name || !age || !gender) {
        showMessage("กรุณากรอกชื่อ อายุ และเพศให้ครบ", "error");
        return;
    }

    try {
        saving = true;
        saveButton.disabled = true;
        saveButton.textContent = "กำลังบันทึก...";
        listStatus.textContent = "";
        formMessage.textContent = "กำลังติดต่อฐานข้อมูล กรุณาอย่ากดบันทึกซ้ำ";
        formMessage.style.display = "block";

        const user = await ensureUser();
        // A Firestore write may remain queued while offline. Do not retry it
        // automatically or unlock the form before its outcome is known.
        const slowWrite = setTimeout(() => {
            formMessage.style.display = "block";
            formMessage.textContent = "ยังไม่ได้รับการยืนยันจาก Firebase กรุณาตรวจอินเทอร์เน็ตและรอ ไม่ต้องกดบันทึกซ้ำ";
        }, 12000);
        try {
        await addDoc(collection(db, "elderly"), {
            ownerId: user.uid,
            privacyConsent: {
                version: "demo-2026-12-23-v1",
                scope: "demo-data-storage-and-optional-nonidentifying-summary",
                collectionAccepted: true,
                disclosureAllowed: disclosure === "yes",
                recordedAt: serverTimestamp()
            },
            name,
            age,
            gender,
            disease: diseases.length ? diseases.join(", ") : "ไม่มีโรคประจำตัว",
            emergencyPhone: emergencyPhone || "",
            caregiverRelation: caregiverRelation || "",
            latestScore: null,
            riskLevel: "ยังไม่ได้ประเมิน",
            assessmentCount: 0,
            createdAt: serverTimestamp()
        });
        } finally { clearTimeout(slowWrite); }

        elderlyForm.reset();
        listStatus.textContent = "✅ Firebase ยืนยันว่าบันทึกข้อมูลแล้ว";
        document.getElementById("addElderlySection").style.display = "none";
        document.getElementById("toggleFormButton").textContent = "➕ เพิ่มข้อมูลผู้สูงอายุ";
        await loadElderly();
    } catch (error) {
        console.error("บันทึกข้อมูลไม่สำเร็จ:", error);
        showMessage("บันทึกไม่สำเร็จ: " + errorText(error), "error");
    } finally {
        saving = false;
        saveButton.disabled = false;
        saveButton.textContent = "บันทึกข้อมูล";
    }
});

async function loadElderly() {
    const generation = ++loadGeneration;
    reloadButton.disabled = true;
    elderlyList.innerHTML = '<div class="loading-message">กำลังโหลดข้อมูล...</div>';
    try {
        const user = await ensureUser();
        // Owner-filtered query only; no composite index is needed for sorting.
        const snapshot = await withDeadline(
            getDocs(query(collection(db, "elderly"), where("ownerId", "==", user.uid))),
            18000, "read-timeout"
        );
        if (generation !== loadGeneration) return;
        const records = snapshot.docs.slice().sort((a, b) =>
            (b.data().createdAt?.toMillis?.() || 0) - (a.data().createdAt?.toMillis?.() || 0));
        if (snapshot.metadata.fromCache) {
            listStatus.textContent = "กำลังแสดงข้อมูลที่มีในเครื่อง อาจยังไม่ใช่ข้อมูลล่าสุดจาก Firebase";
        }
        if (snapshot.empty) {
            elderlyList.innerHTML = `
                <div class="empty-card">
                    👵 <strong>ยังไม่มีข้อมูลผู้สูงอายุ</strong><br>
                    กรุณากด “เพิ่มข้อมูลผู้สูงอายุ” ก่อนเริ่มการประเมิน
                </div>`;
            return;
        }

        elderlyList.innerHTML = "";

        records.forEach(function (documentSnapshot) {
            const person = documentSnapshot.data();
            const personId = documentSnapshot.id;
            const riskDisplay = getRiskDisplay(person.riskLevel);
            const card = document.createElement("article");
            card.className = "elderly-card";

            card.innerHTML = `
                <div class="elderly-card-header">
                    <div class="avatar">👤</div>
                    <div>
                        <h3>${escapeHTML(person.name)}</h3>
                        <p>${person.age || "-"} ปี · ${escapeHTML(person.gender || "-")}</p>
                    </div>
                </div>
                <div class="elderly-details">
                    <p><strong>โรคประจำตัว:</strong> ${escapeHTML(person.disease || "ไม่มีข้อมูล")}</p>
                    <p><strong>ผู้ดูแล:</strong> ${escapeHTML(person.caregiverRelation || person.caregiver || "ไม่มีข้อมูล")}</p>
                </div>
                <p style="font-size:14px">ยินยอมเปิดเผยผลสรุป: ${person.privacyConsent?.disclosureAllowed === true ? 'ยินยอม' : person.privacyConsent?.disclosureAllowed === false ? 'ไม่ยินยอม/ถอนแล้ว' : 'ยังไม่มีบันทึก'}</p>
                ${person.privacyConsent?.disclosureAllowed === true ? '<button type="button" class="withdraw-disclosure" data-id="'+escapeHTML(personId)+'" style="padding:8px;margin:8px 0;border-radius:8px;border:1px solid #b6d8df;background:white">ถอนความยินยอมเปิดเผยผลสรุป</button>' : ''}
                <div class="risk-badge ${riskDisplay.className}">
                    ${riskDisplay.icon} ${riskDisplay.text}
                </div>
               <div class="card-actions">

    <button type="button" class="assess-button"
        data-id="${escapeHTML(personId)}"
        data-name="${escapeHTML(person.name)}"
        data-phone="${escapeHTML(person.emergencyPhone || '')}"
        data-risk="${escapeHTML(person.riskLevel || '')}"
        data-relation="${escapeHTML(person.caregiverRelation || '')}">
        📋 ประเมิน
    </button>

    <button type="button" class="history-button"
        data-id="${escapeHTML(personId)}"
        data-name="${escapeHTML(person.name)}"
        data-phone="${escapeHTML(person.emergencyPhone || '')}"
        data-risk="${escapeHTML(person.riskLevel || '')}"
        data-relation="${escapeHTML(person.caregiverRelation || '')}">
        📊 ดูประวัติ
    </button>

    <button type="button" class="delete-button"
        data-id="${escapeHTML(personId)}"
        data-name="${escapeHTML(person.name)}">
        ลบ
    </button>

</div>`;
               

            elderlyList.appendChild(card);
        });

        addCardEvents();
    } catch (error) {
        if (generation !== loadGeneration) return;
        console.error("โหลดข้อมูลไม่สำเร็จ:", error);
        elderlyList.innerHTML = '<div class="error-card" role="alert">⚠️ ' + escapeHTML(errorText(error)) + '</div>';
    } finally {
        if (generation === loadGeneration) reloadButton.disabled = false;
    }
}

function selectElder(button) {
    const person = {id:button.dataset.id, owner:currentUser.uid, name:button.dataset.name, phone:button.dataset.phone || "", relation:button.dataset.relation || "", risk:button.dataset.risk || ""};
    FG.select(person);
}

function addCardEvents() {
    document.querySelectorAll(".withdraw-disclosure").forEach(button => {
        button.addEventListener("click", async function () {
            if (!confirm("ถอนความยินยอมเปิดเผยผลสรุปของรายการนี้หรือไม่? ไม่กระทบผลที่เปิดเผยไปโดยชอบก่อนหน้า")) return;
            button.disabled = true;
            try {
                await ensureUser();
                await updateDoc(doc(db, "elderly", button.dataset.id), {
                   "privacyConsent.disclosureAllowed": false,
                   "privacyConsent.withdrawnAt": serverTimestamp()
                });
                await loadElderly();
            } catch (error) {
                button.disabled = false;
                alert("ถอนความยินยอมไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อและลองใหม่");
            }
        });
    });
    document.querySelectorAll(".assess-button").forEach(button => {
        button.addEventListener("click", function () {
            selectElder(button);
            window.location.href = "assessment.html";
        });
    });

    document.querySelectorAll(".history-button").forEach(button => {
        button.addEventListener("click", function () {
            selectElder(button);
            window.location.href = "home-tracking.html";
        });
    });

    document.querySelectorAll(".delete-button").forEach(button => {
        button.addEventListener("click", async function () {
            if (!window.confirm(`ต้องการลบข้อมูลของ ${button.dataset.name} ใช่หรือไม่`)) return;
            try {
                await deleteDoc(doc(db, "elderly", button.dataset.id));
                if(FG.current()?.id===button.dataset.id) FG.clear();
                await loadElderly();
            } catch (error) {
                console.error("ลบข้อมูลไม่สำเร็จ:", error);
                alert("ไม่สามารถลบข้อมูลได้");
            }
        });
    });
}

function getRiskDisplay(level) {
    if (level === "ต่ำ") return { icon:"🟢", text:"ความเสี่ยงต่ำ", className:"risk-low" };
    if (level === "ปานกลาง") return { icon:"🟡", text:"ความเสี่ยงปานกลาง", className:"risk-medium" };
    if (level === "สูง") return { icon:"🔴", text:"ความเสี่ยงสูง", className:"risk-high" };
    return { icon:"⚪", text:"ยังไม่ได้ประเมิน", className:"risk-none" };
}

function showMessage(message, type) {
    formMessage.textContent = message;
    formMessage.className = `form-message ${type}`;
    formMessage.style.display = "block";
    setTimeout(() => formMessage.style.display = "none", 3500);
}

function escapeHTML(value) {
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

loadElderly();
