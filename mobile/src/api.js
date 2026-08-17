import axios from "axios";

// Ganti IP ini dengan IPv4 laptop kamu (cek pakai command 'ifconfig' di Mac)
// Contoh Mac: 192.168.1.10
const LOCAL_IP = "172.125.1.69";
const PORT = "5001";

const api = axios.create({
  baseURL: `http://${LOCAL_IP}:${PORT}`,
  headers: {
    "Content-Type": "application/json",
    "Cache-Control": "no-cache, no-store, must-revalidate",
    "Pragma": "no-cache",
    "Expires": "0"
  },
});

export default api;
