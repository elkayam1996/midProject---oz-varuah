// Translate browser speech events into panel status and final transcript updates.
(() => {
  const CHUNK_SIZE = 1200;
  const recognitionErrors = {
    "not-allowed": "Chrome needs microphone access. Select Set up microphone.",
    "service-not-allowed": "Chrome blocked speech recognition. Check your browser settings or type your request.",
    "audio-capture": "Chrome could not find a microphone. Check your microphone and try again.",
    "no-speech": "No speech was heard. Try the microphone again or type your request.",
    network: "Chrome’s speech service could not connect. Try again or type your request.",
    "language-not-supported": "Chrome cannot recognize the selected language. Try another language or type your request.",
  };

  /** Split long replies at sentence or word boundaries, keeping Unicode characters intact. */
  function speechChunks(text) {
    const characters = Array.from(text.trim());
    const chunks = [];
    for (let start = 0; start < characters.length;) {
      const sample = characters.slice(start, start + CHUNK_SIZE);
      let length = sample.length;
      if (characters.length > start + length) {
        const sentence = sample.findLastIndex((char, index) => /[.!?…]/.test(char) && /\s/.test(characters[start + index + 1]));
        const word = sample.findLastIndex(char => /\s/.test(char));
        if (sentence >= CHUNK_SIZE / 2) length = sentence + 1;
        else if (word > 0) length = word;
      }
      const chunk = sample.slice(0, length).join("").trim();
      if (chunk) chunks.push(chunk);
      start += length;
    }
    return chunks;
  }

  /** Match the selected language, including the older Hebrew locale tag used by some voices. */
  function voiceLocale(lang = "") {
    return lang.toLowerCase().replace(/^iw(?=-|$)/, "he");
  }

  /** Give the panel one active speech session and ignore callbacks from replaced sessions. */
  function create({ onStatus, onTranscript }) {
    const Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
    const tts = globalThis.chrome?.tts;
    let session;
    let disposed = false;

    /** Release the active session and report its terminal state to the panel. */
    function end(current, { message = "", error = false, setup = false } = {}) {
      if (session !== current) return;
      session = undefined;
      onStatus({ phase: "idle", message, error, setup });
    }

    /** Invalidate old callbacks before asking Chrome to stop either audio operation. */
    function reset(status) {
      const current = session;
      if (!current) return;
      end(current, status);
      try {
        if (current.recognition) current.recognition.abort();
        else if (current.utteranceStarted) tts.stop();
      } catch {
        // A browser operation can finish just before we ask it to stop.
      }
    }

    /** Start listening in the selected language and emit only finalized segments. */
    function startDictation(lang) {
      if (disposed || !Recognition) return;
      reset();
      const current = {};
      session = current;
      onStatus({ phase: "starting", message: "Starting microphone…" });
      try {
        const recognition = current.recognition = new Recognition();
        recognition.lang = lang;
        recognition.continuous = true;
        let finalIndex = -1;
        recognition.onstart = () => {
          if (session === current && !current.finishing)
            onStatus({ phase: "listening", message: "Listening…" });
        };
        recognition.onresult = event => {
          if (session !== current) return;
          const words = [];
          for (let index = Math.max(event.resultIndex, finalIndex + 1); index < event.results.length; index++) {
            if (!event.results[index].isFinal) break;
            finalIndex = index;
            words.push(event.results[index][0].transcript.trim());
          }
          const transcript = words.filter(Boolean).join(" ");
          if (transcript) onTranscript(transcript);
        };
        recognition.onerror = event => end(current, {
          message: recognitionErrors[event.error] || "Chrome could not finish listening. Try again or type your request.",
          error: true,
          setup: event.error === "not-allowed",
        });
        recognition.onend = () => end(current, {
          message: finalIndex >= 0 ? "Dictation finished. You can edit your draft before sending." : "Microphone stopped.",
        });
        recognition.start();
      } catch (error) {
        const setup = error.name === "NotAllowedError" || error.name === "SecurityError";
        end(current, { message: setup ? recognitionErrors["not-allowed"] : "Chrome could not start the microphone. Try again or type your request.", error: true, setup });
      }
    }

    /** Stop collecting audio and let Chrome deliver the last final recognition result. */
    function stopDictation() {
      const current = session;
      if (!current?.recognition || current.finishing) return;
      current.finishing = true;
      onStatus({ phase: "finishing", message: "Finishing dictation…" });
      try {
        current.recognition.stop();
      } catch {
        reset();
      }
    }

    /** Stop a reply or a pending voice lookup without touching a microphone session. */
    function stopPlayback() {
      if (session && !session.recognition) reset({ message: "Reading stopped." });
    }

    /** Read each bounded chunk using a matching local voice that can signal completion. */
    async function speak(text, lang) {
      if (disposed || !tts || !text.trim()) return;
      reset();
      const current = {};
      session = current;
      onStatus({ phase: "speaking", message: "Preparing to read…" });
      const failure = { message: "Chrome could not read the reply. Try Read aloud again or read it in the panel.", error: true };
      try {
        const locale = voiceLocale(lang);
        const voices = (await tts.getVoices()).filter(voice => !voice.remote && voice.eventTypes?.includes("end")
          && voiceLocale(voice.lang).split("-")[0] === locale.split("-")[0]);
        if (session !== current) return;
        const voice = voices.find(voice => voiceLocale(voice.lang) === locale) ?? voices[0];
        if (!voice) {
          const language = locale.startsWith("he") ? "Hebrew" : "English";
          end(current, { message: `Chrome has no ${language} voice available. Add one in your device’s speech settings and try again.`, error: true });
          return;
        }
        const chunks = speechChunks(text);
        let next = 0;

        /** Issue the next chunk and ignore late events from the previous utterance. */
        function readNext() {
          if (next === chunks.length) return end(current, { message: "Finished reading." });
          const chunk = next++;
          current.utteranceStarted = true;
          const onEvent = event => {
            if (session !== current || chunk !== next - 1) return;
            if (event.type === "start") onStatus({ phase: "speaking", message: "Reading aloud…" });
            if (event.type === "end") readNext();
            if (event.type === "error") end(current, failure);
            if (["interrupted", "cancelled"].includes(event.type)) end(current, { message: "Reading stopped." });
          };
          try {
            tts.speak(chunks[chunk], { lang: voice.lang, voiceName: voice.voiceName,
              ...(voice.extensionId ? { extensionId: voice.extensionId } : {}),
              requiredEventTypes: ["end"], onEvent }).catch(() => {
              if (chunk === next - 1) end(current, failure);
            });
          } catch {
            end(current, failure);
          }
        }

        readNext();
      } catch {
        end(current, failure);
      }
    }

    /** Stop speech and prevent work after a panel is closed. */
    function dispose() {
      disposed = true;
      reset();
    }

    return { canDictate: Boolean(Recognition), canSpeak: Boolean(tts),
      startDictation, stopDictation, speak, stopPlayback, reset, dispose };
  }

  globalThis.ozVoice = { create };
})();
