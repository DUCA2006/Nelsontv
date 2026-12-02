const socket = io("YOUR_BACKEND_URL_HERE");

let peerConnection;

const remoteVideo = document.getElementById("remoteVideo");
const watchStatus = document.getElementById("watchStatus");

const params = new URLSearchParams(window.location.search);
const roomId = params.get("stream");

const config = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" }
  ]
};

if (!roomId) {
  watchStatus.textContent = "No stream found.";
} else {
  watchStatus.textContent = `Watching stream: ${roomId}`;
  socket.emit("join-room", roomId);

  peerConnection = new RTCPeerConnection(config);

  peerConnection.ontrack = (event) => {
    remoteVideo.srcObject = event.streams[0];
    watchStatus.textContent = "Live stream connected";
  };

  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      socket.emit("ice-candidate", {
        roomId,
        candidate: event.candidate
      });
    }
  };

  socket.on("offer", async ({ offer }) => {
    try {
      await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);

      socket.emit("answer", {
        roomId,
        answer
      });
    } catch (err) {
      console.error(err);
      watchStatus.textContent = "Error connecting to stream";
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
}
