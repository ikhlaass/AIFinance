// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { X } from 'lucide-react-native';
import { useAppTheme } from '../contexts/theme-context';
import api from '../api';

const formatRp = (num) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Math.round(Number(num) || 0)).replace('IDR', 'Rp');

export default function PayDebtModal({ visible, debt, wallets, onClose, onSaved }) {
  const { colors } = useAppTheme();
  const [amount, setAmount] = useState('');
  const [walletId, setWalletId] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible && debt) {
      setAmount(String(debt.monthly > 0 ? debt.monthly : debt.remaining || ''));
      setWalletId(debt.walletId ? String(debt.walletId) : '');
    }
  }, [visible, debt]);

  const handleSave = async () => {
    if (!amount) return Alert.alert('Error', 'Nominal bayar wajib diisi');
    
    setLoading(true);
    try {
      await api.post(`/api/debts/${debt.id}/installments`, {
        amount: parseFloat(amount),
        walletId: walletId ? parseInt(walletId, 10) : null
      });
      onSaved();
      onClose();
    } catch (err) {
      Alert.alert('Gagal', 'Tidak dapat memproses pembayaran');
    } finally {
      setLoading(false);
    }
  };

  const s = StyleSheet.create({
    modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    modalContainer: { borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '90%', paddingBottom: 24 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, borderBottomWidth: 1 },
    title: { fontSize: 20, fontWeight: '800' },
    subtitle: { fontSize: 13, marginTop: 4 },
    body: { padding: 24 },
    label: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
    inputContainer: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, height: 56, marginBottom: 20 },
    prefix: { fontSize: 16, fontWeight: '800', marginRight: 12 },
    input: { flex: 1, fontSize: 18, fontWeight: '800', height: '100%' },
    chipRow: { flexDirection: 'row', gap: 10, paddingBottom: 16 },
    chip: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, borderWidth: 1, minWidth: 100, alignItems: 'center' },
    chipActive: { backgroundColor: colors.accentBlue, borderColor: colors.accentBlue },
    chipText: { fontSize: 13, fontWeight: '700' },
    footerBtn: { height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.green, marginTop: 10 },
    footerBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800' }
  });

  if (!debt) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalBg}>
        <View style={[s.modalContainer, { backgroundColor: colors.surface }]}>
          <View style={[s.header, { borderBottomColor: colors.border }]}>
            <View>
              <Text style={[s.title, { color: colors.textPrimary }]}>{debt?.monthly > 0 ? 'Bayar Cicilan' : 'Bayar Hutang'}</Text>
              <Text style={[s.subtitle, { color: colors.textMuted }]}>{debt.name}</Text>
            </View>
            <TouchableOpacity onPress={onClose}><X color={colors.textMuted} size={24} /></TouchableOpacity>
          </View>
          
          <ScrollView style={s.body} keyboardShouldPersistTaps="handled">
            <Text style={[s.label, { color: colors.textMuted }]}>Nominal Bayar</Text>
            <View style={[s.inputContainer, { borderColor: colors.border, backgroundColor: colors.bg }]}>
              <Text style={[s.prefix, { color: colors.textMuted }]}>Rp</Text>
              <TextInput
                style={[s.input, { color: colors.textPrimary }]}
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
                placeholder="0"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            <Text style={[s.label, { color: colors.textMuted }]}>Sumber Dana (Dompet)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
              <TouchableOpacity onPress={() => setWalletId('')} style={[s.chip, { borderColor: colors.border }, !walletId && s.chipActive]}>
                <Text style={[s.chipText, !walletId ? {color:'#FFF'} : {color:colors.textMuted}]}>Manual Saja</Text>
              </TouchableOpacity>
              {wallets.map(w => (
                <TouchableOpacity key={w.id} onPress={() => setWalletId(String(w.id))} style={[s.chip, { borderColor: colors.border }, walletId === String(w.id) && s.chipActive]}>
                  <Text style={[s.chipText, walletId === String(w.id) ? {color:'#FFF'} : {color:colors.textPrimary}]}>{w.name}</Text>
                  <Text style={{ fontSize: 10, color: walletId === String(w.id) ? 'rgba(255,255,255,0.8)' : colors.textMuted, marginTop: 4 }}>{formatRp(w.balance)}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity onPress={handleSave} disabled={loading || !amount} style={s.footerBtn}>
              {loading ? <ActivityIndicator color="#FFF" /> : <Text style={s.footerBtnText}>Konfirmasi Pembayaran</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
