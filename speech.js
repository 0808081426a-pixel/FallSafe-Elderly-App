const speakPageBtn = document.createElement("button");
speakPageBtn.id = "speakPageBtn";
speakPageBtn.className = "speak-page-btn";
speakPageBtn.type = "button";
speakPageBtn.textContent = "🔊 ฟังข้อความ";
Object.assign(speakPageBtn.style, {
  position: "fixed",
  right: "18px",
  bottom: "95px",
  zIndex: "99999",
  border: "0",
  borderRadius: "999px",
  padding: "12px 18px",
  background: "#167fc8",
  color: "#fff",
  fontFamily: '"Prompt", sans-serif',
  fontSize: "16px",
  fontWeight: "600",
  boxShadow: "0 6px 18px rgba(0,0,0,.18)",
  cursor: "pointer"
});
if (window.innerWidth <= 600) {
  speakPageBtn.style.right = "12px";
  speakPageBtn.style.bottom = "88px";
  speakPageBtn.style.padding = "10px 14px";
  speakPageBtn.style.fontSize = "14px";
}
document.body.appendChild(speakPageBtn);

function getPageText() {
  const clone = document.body.cloneNode(true);

  clone.querySelectorAll(
    "script, style, nav, .speak-page-btn, video, audio"
  ).forEach(el => el.remove());

  return clone.innerText
    .replace(/\s+/g, " ")
    .trim();
}

function speakPage() {
  if (!("speechSynthesis" in window)) {
    alert("อุปกรณ์นี้ไม่รองรับการอ่านข้อความ");
    return;
  }

  if (speechSynthesis.speaking) {
    speechSynthesis.cancel();
    speakPageBtn.textContent = "🔊 ฟังข้อความ";
    return;
  }

  const text = getPageText();

  if (!text) {
    alert("ไม่พบข้อความสำหรับอ่าน");
    return;
  }

  const utterance = new SpeechSynthesisUtterance(text);

  utterance.lang = "th-TH";
  utterance.rate = 0.55;
  utterance.pitch = 0.95;
  utterance.volume = 1;

  utterance.onstart = function () {
    speakPageBtn.textContent = "⏹ หยุดอ่าน";
  };

  utterance.onend = function () {
    speakPageBtn.textContent = "🔊 ฟังข้อความ";
  };

  utterance.onerror = function () {
    speakPageBtn.textContent = "🔊 ฟังข้อความ";
  };

  speechSynthesis.speak(utterance);
}

speakPageBtn.addEventListener("click", speakPage);