// @ts-nocheck
import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform, Alert, ScrollView, Dimensions } from 'react-native';
import { X, Building2, Car, Home, Phone, ShoppingBag, User, Briefcase, ChevronRight, ChevronLeft, HandCoins } from 'lucide-react-native';
import { useAppTheme } from '../contexts/theme-context';
import api from '../api';
import { formatRp } from '../utils/format';

const ACCENT = '#5B4CF7';
const { width: SCREEN_W } = Dimensions.get('window');

const debtCategories = [
  { id: "mortgage", label: "KPR Rumah", icon: Home },
  { id: "vehicle", label: "Kredit Kendaraan", icon: Car },
  { id: "credit-card", label: "Kartu Kredit", icon: ShoppingBag },
  { id: "paylater", label: "PayLater", icon: ShoppingBag },
  { id: "bank-loan", label: "Pinjaman Bank", icon: Building2 },
  { id: "personal", label: "Pinjaman Teman", icon: User },
  { id: "business", label: "Pinjaman Usaha", icon: Briefcase },
  { id: "other", label: "Lainnya", icon: HandCoins },
];

export default function AddDebtModal({ visible, onClose, onSaved }) {
  const { colors } = useAppTheme();
  const [loading, setLoading] = useState(false);
  const [wallets, setWallets] = useState([]);
  
  const [step, setStep] = useState(1);
  const today = new Date().toISOString().split('T')[0];

  const [form, setForm] = useState({
    debtType: "personal",
    name: "",
    lenderName: "",
    principal: "",
    dpAmount: "",
    interestRate: "",
    interestType: "fixed",
    tenorMonths: "12",
    startDate: today,
    dueDateDay: "",
    walletId: "",
    autoDebit: false,
    notes: "",
    isExisting: false,
    elapsedMonths: "",
  });

  useEffect(() => {
    if (visible) {
      api.get('/api/wallets').then(res => setWallets(res.data)).catch(console.error);
    }
  }, [visible]);

  const updateForm = (key, val) => setForm(f => ({...f, [key]: val}));

  const resetForm = () => {
    setForm({
      debtType: "personal", name: "", lenderName: "", principal: "", dpAmount: "",
      interestRate: "", interestType: "fixed", tenorMonths: "12", startDate: today,
      dueDateDay: "", walletId: "", autoDebit: false, notes: "", isExisting: false, elapsedMonths: ""
    });
    setStep(1);
  };

  // Live Calculation
  const liveCalc = useMemo(() => {
    const p = Math.max(0, (Number(form.principal) || 0) - (Number(form.dpAmount) || 0));
    const rate = Number(form.interestRate) || 0;
    const t = Math.max(0, Number(form.tenorMonths) || 0);
    const mRate = rate / 12 / 100;

    let mPayment = 0;
    let totalPaid = p;

    if (t > 0) {
      if (form.interestType === 'annuity') {
        mPayment = mRate > 0 ? p * (mRate / (1 - Math.pow(1 + mRate, -t))) : p / t;
        totalPaid = mPayment * t;
      } else if (form.interestType === 'flat' || form.interestType === 'fixed') {
        const totalInt = p * mRate * t;
        mPayment = (p + totalInt) / t;
        totalPaid = p + totalInt;
      } else if (form.interestType === 'effective') {
        mPayment = (p / t) + (p * mRate);
        totalPaid = p + (p * mRate * t);
      } else {
        mPayment = p / t;
        totalPaid = p;
      }
    } else {
      mPayment = 0;
      totalPaid = p;
    }

    return { 
      monthly: Math.round(mPayment), 
      totalInterest: Math.round(totalPaid - p), 
      totalPayment: Math.round(totalPaid), 
      loanAmount: p 
    };
  }, [form]);

  const handleNext = () => {
    if (step === 1) {
      if (!form.name.trim()) return Alert.alert('Error', 'Nama hutang wajib diisi');
      setStep(2);
    } else if (step === 2) {
      if (Number(form.principal) < 100) return Alert.alert('Error', 'Total pinjaman wajib diisi');
      if (Number(form.tenorMonths) < 0) return Alert.alert('Error', 'Tenor tidak boleh negatif');
      setStep(3);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      await api.post('/api/debts', {
        ...form,
        principal: parseFloat(form.principal),
        dpAmount: parseFloat(form.dpAmount) || 0,
        tenorMonths: parseInt(form.tenorMonths, 10),
        annualInterestRate: parseFloat(form.interestRate) || 0,
        dueDateDay: parseInt(form.dueDateDay, 10) || null,
        walletId: form.walletId ? parseInt(form.walletId, 10) : null,
        elapsedMonths: form.isExisting && form.elapsedMonths ? parseInt(form.elapsedMonths, 10) : 0
      });
      onSaved();
      onClose();
      resetForm();
    } catch (err) {
      Alert.alert('Gagal', 'Tidak dapat menyimpan hutang');
    } finally {
      setLoading(false);
    }
  };

  const renderStep1 = () => (
    <View style={s.stepContent}>
      <Text style={[s.label, { color: colors.textMuted }]}>Jenis Hutang</Text>
      <View style={s.catGrid}>
        {debtCategories.map(cat => {
          const Icon = cat.icon;
          const isActive = form.debtType === cat.id;
          return (
            <TouchableOpacity key={cat.id} onPress={() => updateForm('debtType', cat.id)} style={[s.catBtn, { borderColor: colors.border }, isActive && s.catBtnActive]}>
              <Icon size={24} color={isActive ? ACCENT : colors.textMuted} />
              <Text style={[s.catText, { color: colors.textMuted }, isActive && { color: ACCENT }]}>{cat.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={[s.label, { color: colors.textMuted, marginTop: 16 }]}>Nama Hutang *</Text>
      <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]} 
        placeholder="Misal: KPR Rumah Bintaro" placeholderTextColor={colors.textMuted} value={form.name} onChangeText={t => updateForm('name', t)} />

      <Text style={[s.label, { color: colors.textMuted }]}>Pemberi Pinjaman (Bank/Orang)</Text>
      <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]} 
        placeholder="Misal: Bank Mandiri / Budi" placeholderTextColor={colors.textMuted} value={form.lenderName} onChangeText={t => updateForm('lenderName', t)} />
    </View>
  );

  const renderStep2 = () => (
    <View style={s.stepContent}>
      <Text style={[s.label, { color: colors.textMuted }]}>Total Pinjaman / Harga Barang *</Text>
      <TextInput style={[s.input, s.inputLarge, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]} 
        placeholder="10000000" keyboardType="numeric" placeholderTextColor={colors.textMuted} value={form.principal} onChangeText={t => updateForm('principal', t)} />

      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={[s.label, { color: colors.textMuted }]}>DP / Uang Muka</Text>
          <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]} 
            placeholder="0" keyboardType="numeric" placeholderTextColor={colors.textMuted} value={form.dpAmount} onChangeText={t => updateForm('dpAmount', t)} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.label, { color: colors.textMuted }]}>Tenor (Bulan) *</Text>
          <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]} 
            placeholder="12" keyboardType="numeric" placeholderTextColor={colors.textMuted} value={form.tenorMonths} onChangeText={t => updateForm('tenorMonths', t)} />
        </View>
      </View>

      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={[s.label, { color: colors.textMuted }]}>Bunga (%)</Text>
          <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]} 
            placeholder="0" keyboardType="numeric" placeholderTextColor={colors.textMuted} value={form.interestRate} onChangeText={t => updateForm('interestRate', t)} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.label, { color: colors.textMuted }]}>Tipe Bunga</Text>
          <ScrollView horizontal style={[s.chipRow, { borderColor: colors.border }]}>
            {[{id:'fixed',l:'Flat/Fixed'}, {id:'annuity',l:'Anuitas'}, {id:'effective',l:'Efektif'}].map(t => (
              <TouchableOpacity key={t.id} onPress={() => updateForm('interestType', t.id)} style={[s.chip, form.interestType === t.id && s.chipActive]}>
                <Text style={[s.chipText, {color: form.interestType === t.id ? '#FFF' : colors.textMuted}]}>{t.l}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>

      {/* Live Calculation Widget */}
      <View style={s.calcCard}>
        <Text style={s.calcTitle}>ESTIMASI CICILAN</Text>
        <View style={s.row}>
          <View style={{flex:1}}>
            <Text style={s.calcLabel}>Pokok Bersih</Text>
            <Text style={s.calcValSmall}>{formatRp(liveCalc.loanAmount)}</Text>
          </View>
          <View style={{flex:1}}>
            <Text style={s.calcLabel}>Total Bunga</Text>
            <Text style={s.calcValWarn}>{formatRp(liveCalc.totalInterest)}</Text>
          </View>
        </View>
        <View style={{marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(91,76,247,0.1)'}}>
          <Text style={s.calcLabel}>Cicilan per Bulan</Text>
          <Text style={s.calcValBig}>{formatRp(liveCalc.monthly)}</Text>
        </View>
      </View>
    </View>
  );

  const renderStep3 = () => (
    <View style={s.stepContent}>
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={[s.label, { color: colors.textMuted }]}>Tanggal Mulai</Text>
          <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]} 
            placeholder="YYYY-MM-DD" placeholderTextColor={colors.textMuted} value={form.startDate} onChangeText={t => updateForm('startDate', t)} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[s.label, { color: colors.textMuted }]}>Jatuh Tempo (Tgl)</Text>
          <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]} 
            placeholder="Misal: 25" keyboardType="numeric" placeholderTextColor={colors.textMuted} value={form.dueDateDay} onChangeText={t => updateForm('dueDateDay', t)} />
        </View>
      </View>

      <View style={[s.switchRow, { borderColor: colors.border }]}>
        <View>
          <Text style={[s.label, { marginBottom: 2, color: colors.textPrimary }]}>Hutang Sudah Berjalan?</Text>
          <Text style={{ fontSize: 11, color: colors.textMuted }}>Centang jika sebelumnya sudah ada cicilan dibayar</Text>
        </View>
        <TouchableOpacity onPress={() => updateForm('isExisting', !form.isExisting)} style={[s.toggleBox, form.isExisting && s.toggleActive]}>
          {form.isExisting && <View style={s.toggleDot} />}
        </TouchableOpacity>
      </View>

      {form.isExisting && (
        <View>
          <Text style={[s.label, { color: colors.textMuted }]}>Sudah Jalan Berapa Bulan?</Text>
          <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]} 
            placeholder="Misal: 5" keyboardType="numeric" placeholderTextColor={colors.textMuted} value={form.elapsedMonths} onChangeText={t => updateForm('elapsedMonths', t)} />
        </View>
      )}

      <Text style={[s.label, { color: colors.textMuted }]}>Sumber Dana Otomatis (Opsional)</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[s.chipRow2, { borderColor: colors.border }]}>
        <TouchableOpacity onPress={() => updateForm('walletId', '')} style={[s.chip2, !form.walletId && s.chipActive]}>
          <Text style={[s.chipText, !form.walletId ? {color:'#FFF'} : {color:colors.textMuted}]}>Manual Saja</Text>
        </TouchableOpacity>
        {wallets.map(w => (
          <TouchableOpacity key={w.id} onPress={() => updateForm('walletId', String(w.id))} style={[s.chip2, form.walletId === String(w.id) && s.chipActive]}>
            <Text style={[s.chipText, form.walletId === String(w.id) ? {color:'#FFF'} : {color:colors.textMuted}]}>{w.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      
      <Text style={[s.label, { color: colors.textMuted }]}>Catatan Tambahan (Opsional)</Text>
      <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]} 
        placeholder="Catatan..." placeholderTextColor={colors.textMuted} value={form.notes} onChangeText={t => updateForm('notes', t)} />
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalBg}>
        <View style={[s.modalContainer, { backgroundColor: colors.surface }]}>
          {/* Header */}
          <View style={[s.header, { borderBottomColor: colors.border }]}>
            <View>
              <Text style={[s.title, { color: colors.textPrimary }]}>Tambah Hutang</Text>
              <Text style={[s.subtitle, { color: colors.textMuted }]}>Langkah {step} dari 3</Text>
            </View>
            <TouchableOpacity onPress={() => { onClose(); resetForm(); }}><X color={colors.textMuted} size={24} /></TouchableOpacity>
          </View>

          {/* Progress */}
          <View style={[s.progressBar, { backgroundColor: colors.border }]}>
            <View style={[s.progressFill, { width: `${(step/3)*100}%` }]} />
          </View>

          <ScrollView style={s.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {step === 1 && renderStep1()}
            {step === 2 && renderStep2()}
            {step === 3 && renderStep3()}
          </ScrollView>

          {/* Footer actions */}
          <View style={[s.footer, { borderTopColor: colors.border }]}>
            {step > 1 ? (
              <TouchableOpacity onPress={() => setStep(step - 1)} style={s.footerBtnOutline}>
                <ChevronLeft color={colors.textPrimary} size={18} />
                <Text style={[s.footerBtnOutlineText, { color: colors.textPrimary }]}>Kembali</Text>
              </TouchableOpacity>
            ) : <View />}

            {step < 3 ? (
              <TouchableOpacity onPress={handleNext} style={s.footerBtnPrimary}>
                <Text style={s.footerBtnPrimaryText}>Lanjut</Text>
                <ChevronRight color="#FFF" size={18} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={handleSave} disabled={loading} style={[s.footerBtnPrimary, { backgroundColor: '#10B981' }]}>
                {loading ? <ActivityIndicator color="#FFF" /> : <Text style={s.footerBtnPrimaryText}>Simpan Hutang</Text>}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContainer: { borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '92%', flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, paddingBottom: 20, borderBottomWidth: 1 },
  title: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { fontSize: 11, fontWeight: '700', marginTop: 2, color: ACCENT, textTransform: 'uppercase', letterSpacing: 1 },
  
  progressBar: { height: 4, width: '100%' },
  progressFill: { height: '100%', backgroundColor: ACCENT },
  
  body: { padding: 24 },
  stepContent: { paddingBottom: 40 },
  
  label: { fontSize: 12, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { borderWidth: 1, borderRadius: 16, padding: 16, fontSize: 15, marginBottom: 16, fontWeight: '600' },
  inputLarge: { fontSize: 18, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 12 },

  // Categories
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginHorizontal: -5 },
  catBtn: { width: (SCREEN_W - 58) / 4 - 5, alignItems: 'center', padding: 12, borderRadius: 16, borderWidth: 1, marginHorizontal: 5, marginBottom: 10 },
  catBtnActive: { backgroundColor: ACCENT + '10', borderColor: ACCENT },
  catText: { fontSize: 10, fontWeight: '700', marginTop: 8, textAlign: 'center' },

  // Chips
  chipRow: { marginBottom: 16, flexDirection: 'row' },
  chipRow2: { marginBottom: 16, flexDirection: 'row', paddingVertical: 5 },
  chip: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, marginRight: 8, borderWidth: 1, borderColor: 'transparent' },
  chip2: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, marginRight: 8, borderWidth: 1 },
  chipActive: { backgroundColor: ACCENT, borderColor: ACCENT },
  chipText: { fontSize: 12, fontWeight: '700' },

  // Switch
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderRadius: 16, borderWidth: 1, marginBottom: 16 },
  toggleBox: { width: 44, height: 24, borderRadius: 12, borderWidth: 1, borderColor: ACCENT, justifyContent: 'center', paddingHorizontal: 2 },
  toggleActive: { backgroundColor: ACCENT },
  toggleDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#FFF', alignSelf: 'flex-end' },

  // Calc Widget
  calcCard: { backgroundColor: ACCENT + '08', borderColor: ACCENT + '20', borderWidth: 1, borderRadius: 16, padding: 16, marginTop: 4, marginBottom: 16 },
  calcTitle: { fontSize: 10, fontWeight: '800', color: ACCENT, letterSpacing: 1, marginBottom: 12 },
  calcLabel: { fontSize: 11, fontWeight: '600', color: ACCENT, opacity: 0.8, marginBottom: 4 },
  calcValSmall: { fontSize: 15, fontWeight: '800', color: ACCENT },
  calcValWarn: { fontSize: 15, fontWeight: '800', color: '#F97316' },
  calcValBig: { fontSize: 24, fontWeight: '900', color: ACCENT },

  // Footer
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderTopWidth: 1 },
  footerBtnOutline: { flexDirection: 'row', alignItems: 'center', padding: 12 },
  footerBtnOutlineText: { fontSize: 14, fontWeight: '700', marginLeft: 4 },
  footerBtnPrimary: { flexDirection: 'row', alignItems: 'center', backgroundColor: ACCENT, paddingHorizontal: 24, paddingVertical: 14, borderRadius: 16 },
  footerBtnPrimaryText: { color: '#FFF', fontSize: 15, fontWeight: '800', marginRight: 4 }
});
