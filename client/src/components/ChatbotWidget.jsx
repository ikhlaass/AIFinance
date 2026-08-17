import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Bot, User } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';

const ChatbotWidget = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      type: 'bot',
      text: 'Halo! Saya AI Assistant dari AIFinance. Ada yang bisa saya bantu terkait keuangan Anda hari ini?',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputValue.trim()) return;

    const userText = inputValue;
    const newUserMsg = {
      id: Date.now(),
      type: 'user',
      text: userText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, newUserMsg]);
    setInputValue('');

    const thinkingId = Date.now() + 1;
    setMessages((prev) => [...prev, {
      id: thinkingId,
      type: 'bot',
      text: '🤔 Memproses transaksi...',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }]);

    try {
      const res = await axios.post('/api/chat', { message: userText });
      
      setMessages((prev) => prev.map(msg => 
        msg.id === thinkingId 
          ? { ...msg, text: res.data.message || 'Berhasil!' } 
          : msg
      ));

      if (res.data.success) {
        // Beri waktu sebentar sebelum reload agar user bisa baca pesan sukses
        setTimeout(() => {
          window.location.reload();
        }, 2000);
      }
    } catch (error) {
      console.error(error);
      setMessages((prev) => prev.map(msg => 
        msg.id === thinkingId 
          ? { ...msg, text: '❌ Gagal menghubungi server atau API key belum di-set.' } 
          : msg
      ));
    }
  };

  return (
    <>
      {/* Floating Action Button */}
      <motion.button
        initial={{ scale: 0 }}
        animate={{ scale: isOpen ? 0 : 1 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 lg:bottom-10 lg:right-10 w-14 h-14 brand-gradient rounded-full flex items-center justify-center text-white shadow-xl shadow-brand/30 z-50 transition-all hover:shadow-brand/50"
      >
        <MessageSquare size={24} />
      </motion.button>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-6 right-6 lg:bottom-10 lg:right-10 w-[350px] sm:w-[400px] h-[500px] max-h-[80vh] bg-card border border-card-border rounded-3xl shadow-2xl z-50 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 brand-gradient-soft border-b border-card-border/50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl brand-gradient p-[1px] shadow-sm">
                  <div className="w-full h-full bg-[#08111f] rounded-[11px] flex items-center justify-center">
                    <Bot size={20} className="text-cyan-400" />
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-text-main leading-tight">AI Assistant</h3>
                  <p className="text-[11px] text-text-muted font-medium flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    Online
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-body/50 text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-all"
              >
                <X size={18} />
              </button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-bg-main/30 scrollbar-thin scrollbar-thumb-card-border scrollbar-track-transparent">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.type === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    msg.type === 'user' 
                      ? 'bg-brand text-white' 
                      : 'bg-card border border-card-border text-cyan-400'
                  }`}>
                    {msg.type === 'user' ? <User size={14} /> : <Bot size={14} />}
                  </div>
                  <div className={`max-w-[75%] flex flex-col ${msg.type === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`px-4 py-2.5 rounded-2xl text-[13px] leading-relaxed shadow-sm ${
                      msg.type === 'user'
                        ? 'bg-brand text-white rounded-tr-sm'
                        : 'bg-card border border-card-border text-text-main rounded-tl-sm'
                    }`}>
                      {msg.text}
                    </div>
                    <span className="text-[10px] text-text-muted mt-1 px-1">{msg.time}</span>
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Input Area */}
            <div className="p-4 bg-card border-t border-card-border/50">
              <form onSubmit={handleSend} className="relative flex items-center">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Ketik pesan..."
                  className="w-full bg-body border border-card-border rounded-xl pl-4 pr-12 py-3 text-[13px] text-text-main placeholder:text-text-muted focus:outline-none focus:border-brand/50 focus:ring-1 focus:ring-brand/40 transition-all"
                />
                <button
                  type="submit"
                  disabled={!inputValue.trim()}
                  className="absolute right-2 w-9 h-9 flex items-center justify-center rounded-lg bg-brand text-white hover:brightness-110 disabled:opacity-50 disabled:hover:brightness-100 transition-all"
                >
                  <Send size={16} className={inputValue.trim() ? 'ml-0.5' : ''} />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default ChatbotWidget;
