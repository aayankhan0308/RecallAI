import { useEffect, useRef, useState } from "react";
import useVoiceInput from "./hooks/useVoiceInput";
import useVoiceOutput from "./hooks/useVoiceOutput";

const API_URL = "http://127.0.0.1:8000";

function App() {
  const [portal, setPortal] = useState("patient");

  const [currentTime, setCurrentTime] = useState(new Date());

useEffect(() => {
  const timer = setInterval(() => {
    setCurrentTime(new Date());
  }, 1000);

  return () => clearInterval(timer);
}, []);

  return (
    <div className="min-h-screen bg-[#f4f7f6] text-[#19332f]">
      {/* HEADER */}
      <header className="border-b border-[#d7e3df] bg-white">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between px-5 py-4 lg:px-8">
          <div className="flex items-center gap-4">
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[#246b61]">
                RecallAI
              </h1>
              <p className="text-xs text-[#71817e]">
                Memory Companion
              </p>
            </div>

            <div className="hidden border-l border-[#d7e3df] pl-4 text-[11px] text-[#879592] sm:block">
              19-12-2026
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-1.5 text-xs text-[#6c7c78] sm:flex">
              <span className="h-2 w-2 rounded-full bg-[#4c9b73]" />
              .
            </div>

            <div className="flex border border-[#d7e3df] bg-[#f7faf9] p-1">
              <button
                onClick={() => setPortal("patient")}
                className={`px-4 py-2 text-sm transition ${
                  portal === "patient"
                    ? "bg-[#2f7d72] text-white"
                    : "text-[#52635f] hover:bg-white"
                }`}
              >
                Patient
              </button>

              <button
                onClick={() => setPortal("caregiver")}
                className={`px-4 py-2 text-sm transition ${
                  portal === "caregiver"
                    ? "bg-[#2f7d72] text-white"
                    : "text-[#52635f] hover:bg-white"
                }`}
              >
                Caregiver
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] px-5 py-7 lg:px-8 lg:py-9">
        {portal === "patient" ? (
          <PatientHome currentTime={currentTime} />
        ) : (
          <CaregiverHome />
        )}
      </main>

      <footer className="mx-auto max-w-[1400px] px-5 pb-7 text-xs text-[#879592] lg:px-8">
        RecallAI
      </footer>
    </div>
  );
}

/* =========================================================
   PATIENT PORTAL
========================================================= */

function PatientHome() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [retrievedMemories, setRetrievedMemories] = useState([]);
  const [asking, setAsking] = useState(false);
  const [chatError, setChatError] = useState("");
  const [memories, setMemories] = useState([]);
  const [loadingMemories, setLoadingMemories] = useState(true);
  const [completedReminders, setCompletedReminders] = useState([]);

  // Facial recognition camera state
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const cameraStreamRef = useRef(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [faceBusy, setFaceBusy] = useState(false);
  const [faceError, setFaceError] = useState("");
  const [faceResult, setFaceResult] = useState(null);
  const [faceConfirmed, setFaceConfirmed] = useState(false);

  const {
    transcript,
    isListening,
    isSupported: isVoiceInputSupported,
    error: voiceError,
    startListening,
    stopListening,
  } = useVoiceInput();

  const {
    speak,
    stopSpeaking,
    isSpeaking,
    isSupported: isVoiceOutputSupported,
  } = useVoiceOutput();

  useEffect(() => {
    if (transcript) {
      setQuestion(transcript);
    }
  }, [transcript]);

  const people = [
    {
      name: "Fahmshan",
      relation: "Brother",
      initials: "F",
    },
    {
      name: "Devyanshi",
      relation: "Sister",
      initials: "D",
    },
    {
      name: "Dr. Aayan",
      relation: "Doctor",
      initials: "A",
    },
  ];

  const [reminders, setReminders] = useState([]);

  useEffect(() => {
    loadMemories();
    loadReminders();
  }, []);


  async function loadMemories() {
    try {
      const response = await fetch(`${API_URL}/api/memories/1`);

      if (!response.ok) {
        throw new Error("Failed to load memories");
      }

      const data = await response.json();
      setMemories(data);
    } catch (error) {
      console.error("Memory Bank error:", error);
    } finally {
      setLoadingMemories(false);
    }
  }

  async function loadReminders() {
  try {
    const response = await fetch(`${API_URL}/api/reminders/1`);

    if (!response.ok) {
      throw new Error("Failed to load reminders");
    }

    const data = await response.json();

    setReminders(data);
    setCompletedReminders(
      data.filter((item) => item.completed).map((item) => item.id)
    );
  } catch (error) {
    console.error("Reminder loading error:", error);
  }
}

  /* =====================================================
     REAL RAG REQUEST
  ===================================================== */

  async function askRecallAI() {
    const cleanQuestion = question.trim();

    if (!cleanQuestion || asking) {
      return;
    }

    stopListening();
    setAsking(true);
    setAnswer("");
    setRetrievedMemories([]);
    setChatError("");

    try {
      const response = await fetch(`${API_URL}/api/chat/ask`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patient_id: 1,
          question: cleanQuestion,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "RecallAI could not answer right now.");
      }

      setAnswer(data.answer || "I couldn't find an answer.");
      setRetrievedMemories(data.retrieved_memories || []);
    } catch (error) {
      console.error("RecallAI error:", error);
      setChatError(
        "I couldn't connect to RecallAI right now. Please try again."
      );
    } finally {
      setAsking(false);
    }
  }

  async function toggleReminder(id) {
    const currentlyCompleted = completedReminders.includes(id);
    const newStatus = !currentlyCompleted;

    try {
      const response = await fetch(`${API_URL}/api/reminders/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          completed: newStatus,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to update reminder");
      }

      setCompletedReminders((current) =>
        newStatus
          ? [...current, id]
          : current.filter((item) => item !== id)
      );
    } catch (error) {
      console.error("Reminder update error:", error);
      alert("Could not save reminder status. Please try again.");
    }
  }

  async function startFaceCamera() {
    setFaceError("");
    setFaceResult(null);
    setFaceConfirmed(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      setFaceError("Camera access is unavailable in this browser. Please use a supported browser on localhost or HTTPS.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: false,
      });
      cameraStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (error) {
      console.error("Camera access error:", error);
      setFaceError("Could not access the camera. Check browser permission and make sure no other app is using it.");
      stopFaceCamera();
    }
  }

  function stopFaceCamera() {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      cameraStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }

  useEffect(() => {
    return () => {
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  async function recognizeFromCamera() {
    if (!videoRef.current || !cameraActive || faceBusy) return;

    const video = videoRef.current;
    if (!video.videoWidth || !video.videoHeight) {
      setFaceError("The camera is not ready yet. Please wait and try again.");
      return;
    }

    setFaceBusy(true);
    setFaceError("");
    setFaceResult(null);
    setFaceConfirmed(false);

    try {
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      context.drawImage(video, 0, 0, canvas.width, canvas.height);

      const imageBlob = await new Promise((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Could not capture a camera image."));
        }, "image/jpeg", 0.9);
      });

      const formData = new FormData();
      formData.append("file", imageBlob, "camera-capture.jpg");

      const response = await fetch(`${API_URL}/api/faces/recognize/1`, {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Face recognition request failed.");
      }

      setFaceResult(data);
    } catch (error) {
      console.error("Face recognition error:", error);
      setFaceError(error.message || "Could not recognize the face. Please try again.");
    } finally {
      setFaceBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[190px_minmax(0,1fr)_250px]">
      {/* =================================================
          LEFT SIDEBAR
      ================================================= */}

      <aside className="hidden lg:block">
        <div className="sticky top-6 border border-[#d7e3df] bg-white">
          <div className="border-b border-[#d7e3df] px-4 py-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7b8986]">
              Today
            </p>
          </div>

          <div className="divide-y divide-[#e4ece9]">
            {reminders.map((reminder) => {
              const completed = completedReminders.includes(reminder.id);

              return (
                <button
                  key={reminder.id}
                  onClick={() => toggleReminder(reminder.id)}
                  className="w-full px-4 py-4 text-left transition hover:bg-[#f6faf8]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#2f7d72]">
                      {reminder.reminder_time}
                    </span>

                    <span
                      className={`h-2 w-2 rounded-full ${
                        completed ? "bg-[#2f7d72]" : "bg-[#e2a94b]"
                      }`}
                    />
                  </div>

                  <p
                    className={`mt-1 text-sm ${
                      completed
                        ? "text-[#83918e] line-through"
                        : "text-[#29413c]"
                    }`}
                  >
                    {reminder.title}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="border-t border-[#d7e3df] bg-[#f8fbfa] px-4 py-3">
            <p className="text-[10px] uppercase tracking-wide text-[#879592]">
              Tap an item when completed
            </p>
          </div>
        </div>
      </aside>

      {/* =================================================
          MAIN CONTENT
      ================================================= */}

      <section className="min-w-0">
        {/* Greeting */}
        <div className="mb-6 border-b border-[#d7e3df] pb-5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#2f7d72]">
            Memory Companion
          </p>

          <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#19332f] sm:text-4xl">
            Good Morning, Sourav.
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#687874]">
            I'm here to help you remember people, routines and moments from
            your Memory Bank.
          </p>
        </div>

        {/* AI BOX */}
        <section className="border border-[#b9d3cc] bg-white">
          <div className="flex items-center justify-between border-b border-[#d7e3df] bg-[#f7faf9] px-5 py-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#2f7d72]">
                Ask RecallAI
              </p>

              <h3 className="mt-1 text-lg font-semibold text-[#19332f]">
                What would you like to remember?
              </h3>
            </div>

            <span className="hidden border border-[#cbded9] px-2 py-1 text-[10px] text-[#71817e] sm:block">
              RAG
            </span>
          </div>

          <div className="p-5">
            <p className="text-sm text-[#6d7d79]">
              Try asking about your family, routines or personal memories.
            </p>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    askRecallAI();
                  }
                }}
                placeholder="Example: Who is Fahmshan?"
                className="min-w-0 flex-1 border border-[#ccdcd8] bg-[#fbfcfc] px-4 py-3 text-sm text-[#19332f] outline-none transition placeholder:text-[#9aa7a4] focus:border-[#78a9a0] focus:ring-2 focus:ring-[#dcefeb]"
              />

              <button
                onClick={askRecallAI}
                disabled={asking}
                className="border border-[#2f7d72] bg-[#2f7d72] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#256b61] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {asking ? "Thinking..." : "Ask RecallAI"}
              </button>

              <button
                onClick={isListening ? stopListening : startListening}
                disabled={!isVoiceInputSupported || asking}
                className={`border px-5 py-3 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  isListening
                    ? "border-[#b85b5b] bg-[#fff4f4] text-[#a34444]"
                    : "border-[#ccdcd8] bg-white text-[#52635f] hover:bg-[#f4f8f7]"
                }`}
                title={
                  !isVoiceInputSupported
                    ? "Speech recognition is not supported in this browser"
                    : isListening
                      ? "Stop listening"
                      : "Speak your question in English"
                }
              >
                {isListening ? "â–  Stop" : "ðŸŽ™ Speak"}
              </button>
            </div>

            {(isListening || voiceError || !isVoiceInputSupported) && (
              <div className="mt-3 text-xs" aria-live="polite">
                {isListening && (
                  <p className="text-[#2f7d72]">
                    Listeningâ€¦ Speak your question in English, then press Ask RecallAI.
                  </p>
                )}
                {voiceError && (
                  <p className="mt-1 text-[#b34d4d]">Microphone: {voiceError}</p>
                )}
                {!isVoiceInputSupported && (
                  <p className="mt-1 text-[#8a6a37]">
                    Speech recognition is unavailable in this browser. Try a supported browser such as Chrome and allow microphone access.
                  </p>
                )}
              </div>
            )}

            {/* Answer */}
            {asking && (
              <div className="mt-5 border-l-4 border-[#78a9a0] bg-[#f5faf8] px-4 py-4">
                <p className="text-xs font-bold uppercase tracking-wide text-[#2f7d72]">
                  RecallAI
                </p>

                <p className="mt-2 text-sm text-[#657570]">
                  Looking through Sourav's Memory Bank...
                </p>
              </div>
            )}

            {chatError && (
              <div className="mt-5 border border-[#e4bcbc] bg-[#fff7f7] px-4 py-4">
                <p className="text-xs font-bold uppercase tracking-wide text-[#b34d4d]">
                  Connection problem
                </p>

                <p className="mt-1 text-sm text-[#7e5c5c]">{chatError}</p>
              </div>
            )}

            {answer && !asking && (
              <div className="mt-5 border-l-4 border-[#2f7d72] bg-[#eef7f4] px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-bold uppercase tracking-wide text-[#2f7d72]">
                    RecallAI
                  </p>

                  <span className="text-[10px] text-[#78908a]">
                    From Memory Bank
                  </span>
                </div>

                <p className="mt-2 text-sm leading-7 text-[#29413c]">
                  {answer}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {isVoiceOutputSupported && (
                    <button
                      onClick={() => (isSpeaking ? stopSpeaking() : speak(answer))}
                      className="border border-[#cfe0db] bg-white px-3 py-2 text-xs font-medium text-[#42645d] transition hover:bg-[#f7faf9]"
                      title={isSpeaking ? "Stop reading" : "Read answer aloud"}
                    >
                      {isSpeaking ? "â–  Stop speaking" : "ðŸ”Š Read answer aloud"}
                    </button>
                  )}
                </div>

                {retrievedMemories.length > 0 && (
                  <div className="mt-4 border-t border-[#d3e5df] pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[#7b8986]">
                      Retrieved memories
                    </p>

                    <div className="mt-2 flex flex-wrap gap-2">
                      {retrievedMemories.slice(0, 3).map((memory) => (
                        <span
                          key={memory.id}
                          className="border border-[#cfe0db] bg-white px-2 py-1 text-[11px] text-[#60716d]"
                        >
                          {memory.title}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* FACIAL RECOGNITION */}
        <section className="mt-6 border border-[#b9d3cc] bg-white">
          <div className="border-b border-[#d7e3df] bg-[#f7faf9] px-5 py-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#2f7d72]">
              Familiar people
            </p>
            <h3 className="mt-1 text-lg font-semibold text-[#19332f]">
              Recognize someone
            </h3>
            <p className="mt-1 text-sm text-[#6d7d79]">
              Start the camera when you're ready, then capture one person's face to check for a possible match.
            </p>
          </div>

          <div className="p-5">
            <div className="overflow-hidden border border-[#d7e3df] bg-[#172b28]">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className={`max-h-[360px] w-full object-contain ${cameraActive ? "block" : "hidden"}`}
                aria-label="Live camera preview"
              />
              {!cameraActive && (
                <div className="flex min-h-[180px] flex-col items-center justify-center px-4 text-center text-sm text-white/80">
                  <span className="text-3xl" aria-hidden="true">ðŸ“·</span>
                  <p className="mt-2">Camera is off</p>
                  <p className="mt-1 text-xs text-white/60">Your camera is only used after you turn it on.</p>
                </div>
              )}
            </div>
            <canvas ref={canvasRef} className="hidden" />

            <div className="mt-3 flex flex-wrap gap-2">
              {!cameraActive ? (
                <button
                  onClick={startFaceCamera}
                  className="border border-[#2f7d72] bg-[#2f7d72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#256b61]"
                >
                  Start camera
                </button>
              ) : (
                <>
                  <button
                    onClick={recognizeFromCamera}
                    disabled={faceBusy}
                    className="border border-[#2f7d72] bg-[#2f7d72] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#256b61] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {faceBusy ? "Checking..." : "Recognize Person"}
                  </button>
                  <button
                    onClick={stopFaceCamera}
                    disabled={faceBusy}
                    className="border border-[#ccdcd8] bg-white px-4 py-2.5 text-sm font-medium text-[#52635f] hover:bg-[#f4f8f7] disabled:opacity-50"
                  >
                    Turn camera off
                  </button>
                </>
              )}
            </div>

            {faceError && (
              <p className="mt-3 border border-[#e4bcbc] bg-[#fff7f7] px-3 py-2 text-xs text-[#a34444]" role="alert">
                {faceError}
              </p>
            )}

            {faceResult && !faceResult.recognized && (
              <div className="mt-4 border border-[#e4d7b8] bg-[#fffaf0] px-4 py-3">
                <p className="text-sm font-semibold text-[#776443]">No confident match</p>
                <p className="mt-1 text-xs leading-5 text-[#776443]">
                  {faceResult.message || "RecallAI could not find a confident match. Please don't assume the person's identity."}
                </p>
              </div>
            )}

            {faceResult?.recognized && faceResult.candidate && (
              <div className="mt-4 border border-[#cbded9] bg-[#f5faf8] px-4 py-4" aria-live="polite">
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#2f7d72]">
                  Possible familiar person
                </p>
                <p className="mt-2 text-lg font-semibold text-[#19332f]">
                  {faceResult.candidate.name}
                </p>
                <p className="mt-1 text-sm text-[#687874]">
                  {faceResult.candidate.relationship || "Relationship not recorded"}
                </p>
                {!faceConfirmed ? (
                  <>
                    <p className="mt-3 text-sm text-[#52635f]">
                      Is this the person shown? Please confirm with the person or caregiver.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        onClick={() => setFaceConfirmed(true)}
                        className="border border-[#2f7d72] bg-[#2f7d72] px-3 py-2 text-xs font-semibold text-white hover:bg-[#256b61]"
                      >
                        Yes, this is the person
                      </button>
                      <button
                        onClick={() => {
                          setFaceResult({ recognized: false, message: "Match was not confirmed. Please try again or ask a caregiver." });
                          setFaceConfirmed(false);
                        }}
                        className="border border-[#ccdcd8] bg-white px-3 py-2 text-xs font-medium text-[#52635f] hover:bg-[#f4f8f7]"
                      >
                        No / Not sure
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="mt-3 text-sm font-medium text-[#2f7d72]">
                    Confirmation recorded on this screen. This does not verify identity or save a permanent confirmation.
                  </p>
                )}
              </div>
            )}
            <p className="mt-3 text-[11px] leading-5 text-[#879592]">
              Privacy: The captured image is sent to your local RecallAI backend for comparison. It is not saved by this screen. Recognition is a suggestion only, not authentication or proof of identity.
            </p>
          </div>
        </section>

        {/* MOBILE REMINDERS */}
        <section className="mt-6 lg:hidden">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase tracking-wide text-[#52635f]">
              Today's reminders
            </h3>

            <span className="text-xs text-[#879592]">
              {completedReminders.length}/{reminders.length} done
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {reminders.map((reminder) => {
              const completed = completedReminders.includes(reminder.id);

              return (
                <button
                  key={reminder.id}
                  onClick={() => toggleReminder(reminder.id)}
                  className="border border-[#d7e3df] bg-white p-4 text-left"
                >
                  <span className="text-xs font-semibold text-[#2f7d72]">
                    {reminder.reminder_time}
                  </span>

                  <p
                    className={`mt-1 text-sm ${
                      completed ? "line-through text-[#879592]" : ""
                    }`}
                  >
                    {reminder.title}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* RECENT MEMORIES */}
        <section className="mt-7">
          <div className="mb-3 flex items-end justify-between border-b border-[#d7e3df] pb-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7b8986]">
                Personal memories
              </p>

              <h3 className="mt-1 text-xl font-bold">Recent memories</h3>
            </div>

            <span className="text-xs text-[#879592]">
              {memories.length} stored
            </span>
          </div>

          {loadingMemories ? (
            <div className="border border-[#d7e3df] bg-white p-5 text-sm text-[#879592]">
              Loading Memory Bank...
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {memories.slice(0, 6).map((memory) => (
                <div
                  key={memory.id}
                  className="border border-[#d7e3df] bg-white p-4 transition hover:border-[#a8c8c0]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-[#2f7d72]">
                      {memory.category}
                    </span>

                    <span className="text-[10px] text-[#a0aaa7]">
                      #{memory.id}
                    </span>
                  </div>

                  <p className="mt-2 text-sm font-semibold text-[#29413c]">
                    {memory.title}
                  </p>

                  <p className="mt-1 text-sm leading-6 text-[#71817e]">
                    {memory.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </section>

      {/* =================================================
          RIGHT SIDEBAR
      ================================================= */}

      <aside className="hidden lg:block">
        <div className="sticky top-6 space-y-4">
          {/* People */}
          <div className="border border-[#d7e3df] bg-white">
            <div className="border-b border-[#d7e3df] px-4 py-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7b8986]">
                Familiar people
              </p>

              <h3 className="mt-1 font-semibold">People you know</h3>
            </div>

            <div className="divide-y divide-[#e4ece9]">
              {people.map((person) => (
                <div
                  key={person.name}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e5f1ee] text-sm font-bold text-[#2f7d72]">
                    {person.initials}
                  </div>

                  <div>
                    <p className="text-sm font-medium">{person.name}</p>

                    <p className="text-xs text-[#879592]">
                      {person.relation}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Status */}
          <div className="border border-[#d7e3df] bg-[#f8fbfa] p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7b8986]">
              Status
            </p>

            <div className="mt-3 space-y-2 text-xs">
              <StatusRow label="Memory Bank" active />
              <StatusRow label="Gemini RAG" active />
              <StatusRow label="pgvector" active />
              <StatusRow label="Voice input" active={isVoiceInputSupported} />
              <StatusRow label="Voice output" active={isVoiceOutputSupported} />
              <StatusRow label="Face recognition" active />
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

/* =========================================================
   CAREGIVER PORTAL
========================================================= */

function CaregiverHome() {
  const [memories, setMemories] = useState([]);
  const [newMemory, setNewMemory] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadMemories();
  }, []);

  async function loadMemories() {
    try {
      const response = await fetch(`${API_URL}/api/memories/1`);

      if (!response.ok) {
        throw new Error("Failed to load memories");
      }

      const data = await response.json();
      setMemories(data);
    } catch (error) {
      console.error("Memory Bank error:", error);
    } finally {
      setLoading(false);
    }
  }

  async function addMemory() {
    if (!newMemory.trim() || saving) {
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(`${API_URL}/api/memories/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          patient_id: 1,
          category: "Personal",
          title: "New Memory",
          content: newMemory.trim(),
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to add memory");
      }

      setNewMemory("");
      setShowForm(false);

      await loadMemories();
    } catch (error) {
      console.error("Add memory error:", error);
      alert("Could not add memory.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="border-b border-[#d7e3df] pb-5">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#2f7d72]">
          Caregiver Portal
        </p>

        <div className="mt-2 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-3xl font-bold tracking-tight">
              Sourav's Memory Bank
            </h2>

            <p className="mt-2 max-w-2xl text-sm text-[#71817e]">
              Manage the patient-specific information RecallAI can use when
              answering memory questions.
            </p>
          </div>

          <span className="border border-[#d7e3df] bg-white px-3 py-2 text-xs text-[#71817e]">
            Patient ID: 01
          </span>
        </div>
      </section>

      {/* Stats */}
      <section className="grid gap-3 sm:grid-cols-3">
        <Stat title="Memories" value={memories.length} />
        <Stat title="People" value="3" />
        <Stat title="Today's reminders" value="4" />
      </section>

      {/* Memory Bank */}
      <section className="border border-[#cbdcd7] bg-white">
        <div className="flex flex-col justify-between gap-3 border-b border-[#d7e3df] bg-[#f8fbfa] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7b8986]">
              Data source
            </p>

            <h3 className="mt-1 text-lg font-semibold">Memory Bank</h3>
          </div>

          <button
            onClick={() => setShowForm(!showForm)}
            className="border border-[#2f7d72] bg-[#2f7d72] px-4 py-2 text-sm font-semibold text-white hover:bg-[#256b61]"
          >
            {showForm ? "Close" : "+ Add Memory"}
          </button>
        </div>

        {showForm && (
          <div className="border-b border-[#d7e3df] bg-[#f5f9f7] p-5">
            <p className="text-sm font-medium">
              Add something RecallAI should remember
            </p>

            <input
              value={newMemory}
              onChange={(e) => setNewMemory(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  addMemory();
                }
              }}
              placeholder="Example: Sourav enjoys morning walks."
              className="mt-3 w-full border border-[#ccdcd8] bg-white px-4 py-3 text-sm outline-none focus:border-[#78a9a0] focus:ring-2 focus:ring-[#dcefeb]"
            />

            <div className="mt-3 flex gap-2">
              <button
                onClick={addMemory}
                disabled={saving}
                className="border border-[#2f7d72] bg-[#2f7d72] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save Memory"}
              </button>

              <button
                onClick={() => {
                  setNewMemory("");
                  setShowForm(false);
                }}
                className="border border-[#ccdcd8] bg-white px-4 py-2 text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="p-5 text-sm text-[#879592]">
            Loading Memory Bank...
          </div>
        ) : (
          <div className="divide-y divide-[#e4ece9]">
            {memories.map((memory) => (
              <div
                key={memory.id}
                className="px-5 py-4 transition hover:bg-[#fafcfb]"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-[#2f7d72]">
                    {memory.category}
                  </span>

                  <span className="text-[10px] text-[#a0aaa7]">
                    ID {memory.id}
                  </span>
                </div>

                <p className="mt-1 text-sm font-semibold">
                  {memory.title}
                </p>

                <p className="mt-1 max-w-4xl text-sm leading-6 text-[#71817e]">
                  {memory.content}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Demo note */}
      <div className="border-l-4 border-[#d5a34e] bg-[#fffaf0] px-4 py-3 text-xs leading-5 text-[#776443]">
        <strong></strong>
      </div>
    </div>
  );
}

/* =========================================================
   SMALL COMPONENTS
========================================================= */

function StatusRow({ label, active = false }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[#61716d]">{label}</span>

      <span
        className={`flex items-center gap-1.5 ${
          active ? "text-[#3f8b68]" : "text-[#a0aaa7]"
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            active ? "bg-[#3f8b68]" : "bg-[#aab5b2]"
          }`}
        />

        {active ? "Ready" : "Later"}
      </span>
    </div>
  );
}

function Stat({ title, value }) {
  return (
    <div className="border border-[#d7e3df] bg-white px-5 py-4">
      <p className="text-xs uppercase tracking-wide text-[#7b8986]">
        {title}
      </p>

      <p className="mt-1 text-2xl font-bold text-[#2f7d72]">
        {value}
      </p>
    </div>
  );
}

export default App;
