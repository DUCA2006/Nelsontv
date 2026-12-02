import { io } from "socket.io-client";

const socket = io("https://your-nelsontv-signaling.onrender.com", {
  transports: ["websocket", "polling"],
});

let peerConnection = null;
let roomId = null;

const remoteVideo = document.getElementById("remoteVideo");
const watchStatus = document.getElementById("watchStatus");

const rtcConfig = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
};

function setStatus(text) {
  watchStatus.textContent = text;
}

socket.on("connect", () => {
  console.log("Socket connected:", socket.id);
});

socket.on("connect_error", (err) => {
  console.error("Socket connect error:", err.message);
  setStatus("Backend connection failed");
});

const params = new URLSearchParams(window.location.search);
roomId = params.get("stream");

if (!roomId) {
  setStatus("No stream found.");
} else {
  setStatus(`Watching stream: ${roomId}`);
  socket.emit("join-room", roomId);

  peerConnection = new RTCPeerConnection(rtcConfig);

  peerConnection.ontrack = (event) => {
    remoteVideo.srcObject = event.streams[0];
    remoteVideo.play().catch(() => {});
    setStatus("Live stream connected");
  };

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
      setStatus("Live stream connected");
    }
    if (["failed", "disconnected", "closed"].includes(peerConnection.connectionState)) {
      setStatus(`Connection ${peerConnection.connectionState}`);
    }
  };

  socket.on("offer", async ({ offer }) => {
    if (!offer || !peerConnection) return;

    try {
      await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);

      socket.emit("answer", {
        roomId,
        answer
      });

      setStatus("Answer sent");
    } catch (err) {
      console.error(err);
      setStatus("Error connecting to stream");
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
}
