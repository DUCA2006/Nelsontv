const socket = io("YOUR_BACKEND_URL_HERE");

let localStream;
let peerConnection;
let roomId;

const startBtn = document.getElementById("startBtn");
const goLiveBtn = document.getElementById("goLiveBtn");
const stopBtn = document.getElementById("stopBtn");
const localVideo = document.getElementById("localVideo");
const statusText = document.getElementById("status");
const shareLink = document.getElementById("shareLink");

const config = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" }
  ]
};

startBtn.addEventListener("click", async () => {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true
    });

    localVideo.srcObject = localStream;
    statusText.textContent = "Status: Camera ready";
    goLiveBtn.disabled = false;
    stopBtn.disabled = false;
  } catch (error) {
    console.error(error);
    statusText.textContent = "Status: Camera access denied";
  }
});

goLiveBtn.addEventListener("click", async () => {
  roomId = Math.random().toString(36).substring(2, 10);
  socket.emit("join-room", roomId);

  const link = `${window.location.origin}/watch.html?stream=${roomId}`;
  shareLink.innerHTML = `Share this link: <a href="${link}" target="_blank">${link}</a>`;
  statusText.textContent = "Status: Live";

  peerConnection = new RTCPeerConnection(config);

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

  const offer = await peerConnection.createOffer();
  await peerConnection.setLocalDescription(offer);

  socket.emit("offer", {
    roomId,
    offer
  });
});

socket.on("answer", async ({ answer }) => {
  if (peerConnection) {
    await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
  }
});

socket.on("ice-candidate", async ({ candidate }) => {
  if (peerConnection && candidate) {
    try {
      await peerConnection.addIceCandidate(candidate);
    } catch (err) {
      console.error("Error adding ICE candidate:", err);
    }
  }
});

stopBtn.addEventListener("click", () => {
  if (localStream) {
    localStream.getTracks().forEach(track => track.stop());
    localVideo.srcObject = null;
  }

  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
  }

  statusText.textContent = "Status: Stopped";
  goLiveBtn.disabled = true;
  stopBtn.disabled = true;
  shareLink.textContent = "";
});
