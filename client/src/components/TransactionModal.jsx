import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { X, Calendar, DollarSign, Tag, FileText, CreditCard, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const TransactionModal = ({ isOpen, onClose, onFinish, transactionToEdit }) => {
  const [wallets, setWallets] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  // Form State
  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [walletId, setWalletId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    if (isOpen) {
      axios.get('/api/wallets').then(res => {
        setWallets(res.data);
        if (res.data.length > 0 && !transactionToEdit) setWalletId(res.data[0].id);
      }).catch(console.error);
    }
  }, [isOpen]);

  // Efek memori saat tombol edit diklik
  useEffect(() => {
    if (isOpen && transactionToEdit) {
      setType(transactionToEdit.type || 'expense');
      setAmount(transactionToEdit.amount || '');
      setCategory(transactionToEdit.category || '');
      setDescription(transactionToEdit.description || '');
      setWalletId(transactionToEdit.wallet_id || '');
      if (transactionToEdit.date) {
        setDate(transactionToEdit.date.split('T')[0]);
      }
    } else if (isOpen) {
      setType('expense');
      setAmount('');
      setCategory('');
      setDescription('');
      setDate(new Date().toISOString().split('T')[0]);
    }
  }, [isOpen, transactionToEdit]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!amount || !category || !walletId) return alert('Lengkapi data wajib!');

    setIsLoading(true);
    try {
      if (transactionToEdit) {
        await axios.put(`/api/transactions/${transactionToEdit.id}`, {
          type,
          amount: parseFloat(amount),
          category,
          description,
          wallet_id: walletId,
          transaction_date: date
        });
      } else {
        await axios.post('/api/transactions', {
          type,
          amount: parseFloat(amount),
          category,
          description,
          wallet_id: walletId,
          transaction_date: date
        });
      }
      onFinish(); // Callback to refresh data
      onClose(); // Close modal
    } catch (error) {
      console.error(error);
      alert('Gagal menambahkan transaksi');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3.5 sm:p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-md sm:max-w-lg bg-card card-gradient rounded-2xl sm:rounded-3xl border border-card-border shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className="flex justify-between items-center px-4 py-3 sm:px-6 sm:py-4 md:py-5 border-b border-card-border/50 shrink-0">
          <div>
            <h2 className="text-base sm:text-xl font-black text-text-main">
              {transactionToEdit ? 'Edit Transaksi' : 'Tambah Transaksi'}
            </h2>
            <p className="text-[10px] sm:text-xs text-text-muted font-bold tracking-wider uppercase">Input Manual Keuangan</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg sm:rounded-xl bg-body/50 text-text-muted hover:text-rose-500 hover:bg-rose-500/10 transition-all cursor-pointer z-10 shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-3.5 sm:p-6 md:p-7 space-y-3 sm:space-y-4 overflow-y-auto flex-1">

          {/* Type Selector */}
          <div className="grid grid-cols-2 gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setType('expense')}
              className={cn(
                "flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-3 sm:px-4 rounded-xl sm:rounded-2xl border transition-all text-xs sm:text-sm font-black uppercase tracking-wider",
                type === 'expense'
                  ? "border-rose-500 bg-rose-500/10 text-rose-500 shadow-sm"
                  : "border-card-border bg-body/50 text-text-muted hover:border-text-muted/30"
              )}
            >
              <ArrowDownRight size={14} className="shrink-0" /> <span className="truncate">Pengeluaran</span>
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              className={cn(
                "flex items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-3 sm:px-4 rounded-xl sm:rounded-2xl border transition-all text-xs sm:text-sm font-black uppercase tracking-wider",
                type === 'income'
                  ? "border-emerald-500 bg-emerald-500/10 text-emerald-500 shadow-sm"
                  : "border-card-border bg-body/50 text-text-muted hover:border-text-muted/30"
              )}
            >
              <ArrowUpRight size={14} className="shrink-0" /> <span className="truncate">Pemasukan</span>
            </button>
          </div>

          <div className="space-y-2.5 sm:space-y-3.5">
            {/* Amount */}
            <div>
              <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Jumlah (Rp)</label>
              <div className="relative">
                <DollarSign size={15} className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                <input
                  type="number"
                  value={amount}
                  onChange={e => setAmount(e.target.value)}
                  placeholder="Contoh: 15000"
                  required
                  className="w-full bg-body border border-card-border text-text-main text-sm sm:text-lg rounded-xl sm:rounded-2xl pl-8 sm:pl-10 pr-3 sm:pr-4 py-2 sm:py-3 outline-none focus:border-brand transition-all font-bold"
                />
              </div>
            </div>

            {/* Category */}
            <div>
              <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Kategori</label>
              <div className="relative">
                <Tag size={14} className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                <input
                  type="text"
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  placeholder="Cth: Makanan, Gaji, Transport"
                  required
                  className="w-full bg-body border border-card-border text-text-main text-xs sm:text-sm rounded-xl sm:rounded-2xl pl-8 sm:pl-10 pr-3 sm:pr-4 py-2 sm:py-3 outline-none focus:border-brand transition-all font-medium"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Catatan / Deskripsi</label>
              <div className="relative">
                <FileText size={14} className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
                <input
                  type="text"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Cth: Bayar Nasi Padang pakai ayam"
                  className="w-full bg-body border border-card-border text-text-main text-xs sm:text-sm rounded-xl sm:rounded-2xl pl-8 sm:pl-10 pr-3 sm:pr-4 py-2 sm:py-3 outline-none focus:border-brand transition-all font-medium"
                />
              </div>
            </div>

            {/* Wallet */}
            <div>
              <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Dompet</label>
              <div className="relative">
                <CreditCard size={14} className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
                <select
                  value={walletId}
                  onChange={e => setWalletId(e.target.value)}
                  required
                  className="w-full bg-body border border-card-border text-text-main text-xs sm:text-sm rounded-xl sm:rounded-2xl pl-7 sm:pl-9 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none focus:border-brand transition-all font-medium appearance-none"
                >
                  <option value="" disabled>Pilih Dompet...</option>
                  {wallets.map(w => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Date */}
            <div>
              <label className="text-[10px] sm:text-xs font-bold text-text-muted uppercase tracking-wider mb-1 sm:mb-1.5 block">Tanggal</label>
              <div className="relative">
                <Calendar size={14} className="absolute left-2.5 sm:left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
                <input
                  type="date"
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  required
                  className="w-full bg-body border border-card-border text-text-main text-xs sm:text-sm rounded-xl sm:rounded-2xl pl-7 sm:pl-9 pr-2 sm:pr-3 py-2 sm:py-2.5 outline-none focus:border-brand transition-all font-medium appearance-none block"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 sm:py-3.5 bg-brand hover:brightness-110 text-white rounded-xl sm:rounded-2xl text-xs sm:text-sm font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-md shadow-blue-500/20 active:scale-95 disabled:opacity-50 mt-1 sm:mt-2"
          >
            {isLoading ? 'Menyimpan...' : 'Simpan Transaksi'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default TransactionModal;
