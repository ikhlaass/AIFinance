import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Bot, User, Wallet } from 'lucide-react';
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
  const [isLoading, setIsLoading] = useState(false);
  const [pendingTx, setPendingTx] = useState(null);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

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
      const res = await axios.post('/api/chat', {
        walletId: wallet.id,
        walletName: wallet.name,
        pendingTx,
      });

      setPendingTx(null);

      const botMsg = {
        id: Date.now() + 1,
        type: 'bot',
        text: res.data.message || 'Berhasil dicatat!',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, botMsg]);

      if (res.data.success && res.data.isTransaction) {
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
    if (!inputValue.trim() || isLoading) return;

    const userText = inputValue;
    const newUserMsg = {
      id: Date.now(),
      type: 'user',
      text: userText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, newUserMsg]);
    setInputValue('');
    setIsLoading(true);

    try {
      const historyPayload = messages.slice(-6).map(m => ({ type: m.type, text: m.text }));
      const res = await axios.post('/api/chat', { 
        message: userText,
        history: historyPayload,
        pendingTx: pendingTx,
      });
      
      const botMsg = {
        id: Date.now() + 1,
        type: 'bot',
        text: res.data.message || 'Berhasil!',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        availableWallets: res.data.availableWallets,
      };

      if (res.data.needWallet) {
        setPendingTx(res.data.pendingTx);
      } else if (res.data.isTransaction) {
        setPendingTx(null);
        document.dispatchEvent(new CustomEvent("portfolio-changed"));
      }

      setMessages((prev) => [...prev, botMsg]);
    } catch (error) {
      console.error(error);
      const errMsg = {
        id: Date.now() + 1,
        type: 'bot',
        text: '❌ Gagal menghubungi server atau model AI.',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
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
        className="fixed bottom-5 right-4 sm:bottom-6 sm:right-6 lg:bottom-10 lg:right-10 w-12 h-12 sm:w-14 sm:h-14 brand-gradient rounded-full flex items-center justify-center text-white shadow-xl shadow-brand/30 z-50 transition-all hover:shadow-brand/50"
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
            className="fixed bottom-4 right-4 left-4 sm:left-auto sm:bottom-6 sm:right-6 lg:bottom-10 lg:right-10 sm:w-[400px] h-[500px] max-h-[82vh] bg-card border border-card-border rounded-3xl shadow-2xl z-50 flex flex-col overflow-hidden"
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
                    Fast AI Online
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
                    <div className={`px-4 py-2.5 rounded-2xl text-[13px] leading-relaxed shadow-sm whitespace-pre-wrap ${
                      msg.type === 'user'
                        ? 'bg-brand text-white rounded-tr-sm'
                        : 'bg-card border border-card-border text-text-main rounded-tl-sm'
                    }`}>
                      {msg.text}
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

            {/* Input Area */}
            <div className="p-4 bg-card border-t border-card-border/50">
              <form onSubmit={handleSend} className="relative flex items-center">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Ketik pesan atau catat transaksi..."
                  className="w-full bg-body border border-card-border rounded-xl pl-4 pr-12 py-3 text-[13px] text-text-main placeholder:text-text-muted focus:outline-none focus:border-brand/50 focus:ring-1 focus:ring-brand/40 transition-all"
                />
                <button
                  type="submit"
                  disabled={!inputValue.trim() || isLoading}
                  className="absolute right-2 w-9 h-9 flex items-center justify-center rounded-lg bg-brand text-white hover:brightness-110 disabled:opacity-50 transition-all"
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
