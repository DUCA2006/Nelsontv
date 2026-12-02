import { io } from "socket.io-client";

const socket = io("https://your-nelsontv-signaling.onrender.com", {
  transports: ["websocket", "polling"],
});

let localStream = null;
let peerConnection = null;
let roomId = null;

const startBtn = document.getElementById("startBtn");
const goLiveBtn = document.getElementById("goLiveBtn");
const stopBtn = document.getElementById("stopBtn");
const localVideo = document.getElementById("localVideo");
const statusText = document.getElementById("status");
const shareLink = document.getElementById("shareLink");

const rtcConfig = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
};

function setStatus(text) {
  statusText.textContent = `Status: ${text}`;
}

socket.on("connect", () => {
  console.log("Socket connected:", socket.id);
  setStatus("Connected");
});

socket.on("connect_error", (err) => {
  console.error("Socket connect error:", err.message);
  setStatus("Backend connection failed");
});

startBtn.addEventListener("click", async () => {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true
    });

    localVideo.srcObject = localStream;
    goLiveBtn.disabled = false;
    stopBtn.disabled = false;
    setStatus("Camera ready");
  } catch (err) {
    console.error(err);
    setStatus("Camera access denied");
  }
});

goLiveBtn.addEventListener("click", async () => {
  if (!localStream) {
    setStatus("Start camera first");
    return;
  }

  roomId = Math.random().toString(36).slice(2, 10);

  socket.emit("join-room", roomId);

  const link = `${window.location.origin}/watch.html?stream=${roomId}`;
  shareLink.innerHTML = `Share this link: <a href="${link}" target="_blank" rel="noopener">${link}</a>`;
  setStatus("Live");

  peerConnection = new RTCPeerConnection(rtcConfig);

  localStream.getTracks().forEach((track) => {
    peerConnection.addTrack(track, localStream);
  });

  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit("ice-candidate", {
        roomId,
        candidate: event.candidate
      });
    }
  };

  peerConnection.onconnectionstatechange = () => {
    console.log("Connection state:", peerConnection.connectionState);
    if (peerConnection.connectionState === "connected") {
      setStatus("Live and connected");
    }
    if (["failed", "disconnected", "closed"].includes(peerConnection.connectionState)) {
      setStatus(`Connection ${peerConnection.connectionState}`);
    }
  };

  try {
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);

    socket.emit("offer", {
      roomId,
      offer
    });

    setStatus("Offer sent");
  } catch (err) {
    console.error(err);
    setStatus("Failed to create offer");
  }
});

socket.on("answer", async ({ answer }) => {
  if (!peerConnection || !answer) return;

  try {
    await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
    console.log("Answer set");
    setStatus("Answer received");
  } catch (err) {
    console.error(err);
    setStatus("Failed to set answer");
  }
});

socket.on("ice-candidate", async ({ candidate }) => {
  if (!peerConnection || !candidate) return;

  try {
    await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
  } catch (err) {
    console.error(err);
  }
});

stopBtn.addEventListener("click", () => {
  if (localStream) {
    localStream.getTracks().forEach((track) => track.stop());
    localStream = null;
    localVideo.srcObject = null;
  }

  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
  }

  roomId = null;
  shareLink.textContent = "";
  goLiveBtn.disabled = true;
  stopBtn.disabled = true;
  setStatus("Stopped");
});
