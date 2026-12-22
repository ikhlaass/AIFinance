import React, { useState, useRef, useEffect } from 'react';
import { 
  MessageSquare, 
  X, 
  Send, 
  Bot, 
  User, 
  Wallet, 
  Paperclip, 
  Mic, 
  MicOff, 
  FileText, 
  Image as ImageIcon, 
  Trash2,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const ChatbotWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      type: 'bot',
      text: 'Halo! Saya AI Assistant dari AIFinance. Anda bisa ketik pesan, kirim foto struk belanja 📸, unggah dokumen PDF 📄, atau gunakan voice note 🎙️ untuk mencatat keuangan!',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [pendingTx, setPendingTx] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);

  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const recordingTimerRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  // Handle File Input (Foto Struk atau PDF)
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Cek ukuran file (maksimal 8MB)
    if (file.size > 8 * 1024 * 1024) {
      alert("Ukuran file maksimal 8MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result;
      const isImage = file.type.startsWith("image/");
      setSelectedFile({
        file,
        preview: isImage ? base64 : null,
        base64,
        mimeType: file.type || (file.name.endsWith(".pdf") ? "application/pdf" : "application/octet-stream"),
        name: file.name,
        size: (file.size / 1024).toFixed(0) + " KB",
        isImage,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const removeSelectedFile = () => {
    setSelectedFile(null);
  };

  // Voice Note Recording (Speech-to-Text Indonesia)
  const startVoiceRecording = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Browser Anda belum mendukung input suara langsung. Silakan gunakan Google Chrome, Safari, atau browser modern lainnya.");
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = "id-ID";
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setIsRecording(true);
        setRecordingTime(0);
        recordingTimerRef.current = setInterval(() => {
          setRecordingTime((prev) => prev + 1);
        }, 1000);
      };

      recognition.onresult = (event) => {
        let currentTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        if (currentTranscript.trim()) {
          setInputValue(currentTranscript);
        }
      };

      recognition.onerror = (err) => {
        console.warn("Speech recognition error:", err.error);
        stopVoiceRecording();
      };

      recognition.onend = () => {
        stopVoiceRecording();
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error("Speech recognition start failed:", err);
      stopVoiceRecording();
    }
  };

  const stopVoiceRecording = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore recognition stop error
      }
      recognitionRef.current = null;
    }
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    setIsRecording(false);
  };

  const handleSelectWallet = async (wallet) => {
    if (isLoading || !pendingTx) return;

    const userText = `Gunakan dompet ${wallet.name}`;
    const newUserMsg = {
      id: Date.now(),
      type: 'user',
      text: userText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, newUserMsg]);
    setIsLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          walletId: wallet.id,
          walletName: wallet.name,
          pendingTx,
        }),
      });
      if (!res.ok) throw new Error('Gagal mencatat transaksi');
      const data = await res.json();

      setPendingTx(null);

      const botMsg = {
        id: Date.now() + 1,
        type: 'bot',
        text: data.message || 'Berhasil dicatat!',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, botMsg]);

      if (data.success && data.isTransaction) {
        document.dispatchEvent(new CustomEvent("portfolio-changed"));
      }
    } catch (error) {
      console.error(error);
      const errMsg = {
        id: Date.now() + 1,
        type: 'bot',
        text: '❌ Gagal mencatat transaksi.',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if ((!inputValue.trim() && !selectedFile) || isLoading) return;

    if (isRecording) {
      stopVoiceRecording();
    }

    const userText = inputValue;
    const fileAttachment = selectedFile ? {
      data: selectedFile.base64,
      mimeType: selectedFile.mimeType,
      name: selectedFile.name,
      preview: selectedFile.preview,
      isImage: selectedFile.isImage,
      size: selectedFile.size,
    } : null;

    const newUserMsg = {
      id: Date.now(),
      type: 'user',
      text: userText,
      file: fileAttachment,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, newUserMsg]);
    setInputValue('');
    setSelectedFile(null);
    setIsLoading(true);

    try {
      const historyPayload = messages.slice(-6).map(m => ({ type: m.type, text: m.text }));
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          file: fileAttachment ? {
            data: fileAttachment.data,
            mimeType: fileAttachment.mimeType,
            name: fileAttachment.name
          } : undefined,
          history: historyPayload,
          pendingTx: pendingTx,
        }),
      });
      if (!res.ok) throw new Error('Gagal memproses pesan AI');
      const data = await res.json();

      const botMsg = {
        id: Date.now() + 1,
        type: 'bot',
        text: data.message || 'Berhasil diproses!',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        availableWallets: data.availableWallets,
      };

      if (data.needWallet) {
        setPendingTx(data.pendingTx);
      } else if (data.isTransaction) {
        setPendingTx(null);
        document.dispatchEvent(new CustomEvent("portfolio-changed"));
      }

      setMessages((prev) => [...prev, botMsg]);
    } catch (error) {
      console.error(error);
      const errMsg = {
        id: Date.now() + 1,
        type: 'bot',
        text: '❌ Gagal memproses data. Pastikan format file sesuai (JPG/PNG/PDF).',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
      />

      {/* Floating Action Button */}
      <motion.button
        initial={{ scale: 0 }}
        animate={{ scale: isOpen ? 0 : 1 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(true)}
        className="fixed bottom-24 right-4 sm:bottom-24 sm:right-6 lg:bottom-8 lg:right-8 w-12 h-12 sm:w-13 sm:h-13 bg-[#3B6EC2] hover:bg-[#325FA9] rounded-full flex items-center justify-center text-white shadow-xl shadow-[#3B6EC2]/30 z-50 transition-all"
      >
        <MessageSquare size={20} className="sm:w-6 sm:h-6" />
      </motion.button>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-24 right-3 left-3 sm:left-auto sm:bottom-24 sm:right-6 lg:bottom-8 lg:right-8 sm:w-[420px] h-[520px] max-h-[76vh] bg-card border border-card-border rounded-3xl shadow-2xl z-50 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 brand-gradient-soft border-b border-card-border/50 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full brand-gradient flex items-center justify-center shadow-sm">
                  <Bot size={20} className="text-text-main" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-text-main leading-tight">AI Assistant</h3>
                  <p className="text-[11px] text-text-muted font-medium flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    Multimodal & Voice Ready
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  if (isRecording) stopVoiceRecording();
                  setIsOpen(false);
                }}
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-body/50 text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-all"
              >
                <X size={18} />
              </button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-bg-main/30 scrollbar-thin scrollbar-thumb-card-border scrollbar-track-transparent">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-2.5 sm:gap-3 ${msg.type === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    msg.type === 'user' 
                      ? 'bg-brand text-white' 
                      : 'bg-card border border-card-border text-cyan-400'
                  }`}>
                    {msg.type === 'user' ? <User size={14} /> : <Bot size={14} />}
                  </div>
                  <div className={`max-w-[80%] flex flex-col ${msg.type === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`px-4 py-2.5 rounded-2xl text-[13px] leading-relaxed shadow-sm whitespace-pre-wrap ${
                      msg.type === 'user'
                        ? 'bg-brand text-white rounded-tr-sm'
                        : 'bg-card border border-card-border text-text-main rounded-tl-sm'
                    }`}>
                      {/* Attachment Rendering in User Bubble */}
                      {msg.file && (
                        <div className="mb-2">
                          {msg.file.isImage ? (
                            <div className="rounded-xl overflow-hidden border border-white/20 max-w-[220px] shadow-sm">
                              <img 
                                src={msg.file.preview || msg.file.data} 
                                alt="Struk Belanja" 
                                className="w-full max-h-48 object-cover rounded-xl hover:scale-105 transition-transform duration-300"
                              />
                            </div>
                          ) : (
                            <div className="p-2.5 rounded-xl bg-black/25 border border-white/20 flex items-center gap-2 text-xs font-semibold">
                              <FileText size={18} className="text-amber-300 shrink-0" />
                              <div className="truncate max-w-[160px]">
                                <p className="truncate text-white font-medium">{msg.file.name}</p>
                                <span className="text-[10px] text-white/70 font-normal">Dokumen PDF ({msg.file.size})</span>
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Text Content */}
                      {msg.text && <div>{msg.text}</div>}

                      {/* Wallet Selection Buttons */}
                      {msg.availableWallets && msg.availableWallets.length > 0 && (
                        <div className="mt-2.5 pt-2 border-t border-card-border/40 flex flex-wrap gap-1.5">
                          {msg.availableWallets.map((w) => (
                            <button
                              key={w.id}
                              type="button"
                              disabled={isLoading}
                              onClick={() => handleSelectWallet(w)}
                              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-body hover:bg-brand/10 border border-card-border hover:border-brand/40 text-xs font-semibold text-text-main hover:text-brand transition-all shadow-xs active:scale-95 disabled:opacity-50"
                            >
                              <Wallet size={12} className="text-cyan-400 shrink-0" />
                              <span>{w.name}</span>
                              <span className="text-[10px] text-text-muted font-normal">
                                ({Number(w.balance).toLocaleString("id-ID")})
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] text-text-muted mt-1 px-1">{msg.time}</span>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Selected File Preview Banner */}
            {selectedFile && (
              <div className="px-4 py-2 bg-body/90 border-t border-card-border flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-2 duration-200">
                <div className="flex items-center gap-2.5 overflow-hidden">
                  {selectedFile.isImage ? (
                    <img 
                      src={selectedFile.preview} 
                      alt="Thumbnail Struk" 
                      className="w-9 h-9 rounded-lg object-cover border border-card-border shrink-0 shadow-xs" 
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                      <FileText size={18} className="text-amber-400" />
                    </div>
                  )}
                  <div className="overflow-hidden">
                    <p className="text-xs font-medium text-text-main truncate max-w-[200px] sm:max-w-[240px]">
                      {selectedFile.name}
                    </p>
                    <p className="text-[10px] text-text-muted">
                      {selectedFile.isImage ? "Foto Struk Belanja" : "Dokumen PDF"} • {selectedFile.size}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={removeSelectedFile}
                  className="w-6 h-6 rounded-md flex items-center justify-center text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-all shrink-0"
                >
                  <X size={14} />
                </button>
              </div>
            )}

            {/* Input & Action Area */}
            <div className="p-3 sm:p-4 bg-card border-t border-card-border/50 shrink-0">
              {isRecording ? (
                /* Interactive Voice Recording Bar */
                <div className="flex items-center justify-between gap-3 bg-rose-500/10 border border-rose-500/30 rounded-xl px-4 py-2.5 animate-in fade-in duration-200">
                  <div className="flex items-center gap-2.5">
                    <span className="relative flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
                    </span>
                    <span className="text-xs font-semibold text-rose-400">
                      Merekam... {Math.floor(recordingTime / 60)}:{recordingTime % 60 < 10 ? `0${recordingTime % 60}` : recordingTime % 60}
                    </span>
                    <span className="text-[11px] text-text-muted truncate max-w-[120px] hidden sm:inline">
                      {inputValue || "Bicaralah sekarang..."}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        stopVoiceRecording();
                        setInputValue("");
                      }}
                      className="px-2.5 py-1 rounded-lg text-xs text-text-muted hover:text-rose-400 hover:bg-rose-500/10 transition-all font-medium"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleSend}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-brand text-white text-xs font-bold hover:brightness-110 shadow-sm shadow-brand/30 transition-all"
                    >
                      <Check size={14} />
                      <span>Kirim</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* Standard Message Input Form */
                <form onSubmit={handleSend} className="flex items-center gap-1.5 sm:gap-2">
                  {/* Tombol Lampiran (Foto Struk / Dokumen PDF) */}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className={`w-9 h-9 flex items-center justify-center rounded-xl border transition-all shrink-0 ${
                      selectedFile 
                        ? 'border-brand bg-brand/10 text-brand' 
                        : 'border-card-border bg-body/60 text-text-muted hover:text-brand hover:border-brand/40'
                    }`}
                    title="Unggah Foto Struk Belanja atau Dokumen PDF"
                  >
                    <Paperclip size={16} />
                  </button>

                  {/* Tombol Voice Note */}
                  <button
                    type="button"
                    onClick={startVoiceRecording}
                    className="w-9 h-9 flex items-center justify-center rounded-xl border border-card-border bg-body/60 text-text-muted hover:text-cyan-400 hover:border-cyan-400/40 transition-all shrink-0"
                    title="Rekam Voice Note (Suara)"
                  >
                    <Mic size={16} />
                  </button>

                  {/* Teks Input */}
                  <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    placeholder={selectedFile ? "Tambah keterangan (opsional)..." : "Ketik pesan / voice / struk..."}
                    className="flex-1 bg-body border border-card-border rounded-xl px-3.5 py-2.5 text-[13px] text-text-main placeholder:text-text-muted focus:outline-none focus:border-brand/50 focus:ring-1 focus:ring-brand/40 transition-all min-w-0"
                  />

                  {/* Tombol Kirim */}
                  <button
                    type="submit"
                    disabled={(!inputValue.trim() && !selectedFile) || isLoading}
                    className="w-9 h-9 flex items-center justify-center rounded-xl bg-brand text-white hover:brightness-110 disabled:opacity-40 transition-all shrink-0 shadow-sm shadow-brand/30"
                  >
                    <Send size={15} className="ml-0.5" />
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default ChatbotWidget;
