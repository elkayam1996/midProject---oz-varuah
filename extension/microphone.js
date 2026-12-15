// Ask Chrome for audio permission on this setup tab and release the microphone immediately.
const allow = document.querySelector("#allow-microphone");
const setupStatus = document.querySelector("#setup-status");

/** Check access on a deliberate click, without keeping audio or starting dictation. */
async function allowMicrophone() {
  allow.disabled = true;
  setupStatus.textContent = "Waiting for Chrome’s microphone permission…";
  setupStatus.removeAttribute("data-error");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    for (const track of stream.getTracks()) track.stop();
    setupStatus.textContent = "Microphone access is ready. Return to your page and select Start microphone in the assistant.";
  } catch (error) {
    setupStatus.textContent = error.name === "NotAllowedError"
      ? "Microphone access is blocked. Check the microphone permission in Chrome’s site settings, then try again."
      : "Chrome could not access a microphone. Check your microphone and try again, or type your request in the assistant.";
    setupStatus.setAttribute("data-error", "");
    allow.disabled = false;
  }
}

allow.addEventListener("click", allowMicrophone);
