// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { X, Wallet as WalletIcon } from 'lucide-react-native';
import { useAppTheme } from '../contexts/theme-context';
import api from '../api';

export default function RecordYieldModal({ visible, asset, onClose, onSaved }) {
  const { colors } = useAppTheme();
  const [wallets, setWallets] = useState([]);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [walletId, setWalletId] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setAmount('');
    setDescription('');
    api.get('/api/wallets').then(res => {
      const list = Array.isArray(res.data) ? res.data : [];
      setWallets(list);
      setWalletId(list[0]?.id ?? null);
    }).catch(() => {});
  }, [visible]);

  const handleSave = async () => {
    if (!amount || !walletId || !asset) {
      Alert.alert('Lengkapi data', 'Jumlah dan dompet tujuan wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/api/assets/yield', {
        asset_id: asset.id,
        wallet_id: walletId,
        amount: parseFloat(amount),
        description: description || `Hasil dari ${asset.name}`,
        transaction_date: new Date().toISOString().split('T')[0],
      });
      onSaved && onSaved();
      onClose();
    } catch (err) {
      Alert.alert('Gagal', 'Tidak bisa mencatat hasil. Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }, colors.cardShadow]}>
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: colors.textPrimary }]}>Catat Hasil</Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>{asset?.name || ''}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.surfaceAlt }]}>
              <X color={colors.textMuted} size={18} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={[styles.label, { color: colors.textMuted }]}>Jumlah Hasil (Rp)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.textPrimary, borderColor: colors.border }]}
              placeholder="Contoh: 65000"
              placeholderTextColor={colors.textMuted}
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
            />

            <Text style={[styles.label, { color: colors.textMuted }]}>Catatan (opsional)</Text>
            <TextInput
              style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.textPrimary, borderColor: colors.border }]}
              placeholder="Cth: Dividen kuartal ini"
              placeholderTextColor={colors.textMuted}
              value={description}
              onChangeText={setDescription}
            />

            <Text style={[styles.label, { color: colors.textMuted }]}>Masuk ke Dompet</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.walletScroll}>
              {wallets.map(w => (
                <TouchableOpacity
                  key={w.id}
                  onPress={() => setWalletId(w.id)}
                  style={[
                    styles.walletChip,
                    { borderColor: colors.border, backgroundColor: colors.surfaceAlt },
                    walletId === w.id && { borderColor: colors.accentBlue, backgroundColor: colors.accentBlueSoft },
                  ]}
                >
                  <WalletIcon size={14} color={walletId === w.id ? colors.accentBlue : colors.textMuted} />
                  <Text style={[styles.walletChipText, { color: walletId === w.id ? colors.accentBlue : colors.textMuted }]}>{w.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity onPress={handleSave} disabled={saving} style={[styles.saveBtn, { backgroundColor: colors.accentBlue }]}>
              {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveBtnText}>Simpan Hasil</Text>}
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, padding: 22, maxHeight: '80%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  title: { fontSize: 18, fontWeight: '800' },
  subtitle: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  closeBtn: { width: 36, height: 36, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },

  label: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  input: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 14, fontSize: 14, fontWeight: '600', marginBottom: 16 },

  walletScroll: { gap: 8, paddingBottom: 4, marginBottom: 20 },
  walletChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5 },
  walletChipText: { fontSize: 12, fontWeight: '700' },

  saveBtn: { paddingVertical: 16, borderRadius: 16, alignItems: 'center', marginBottom: 8 },
  saveBtnText: { color: '#FFF', fontSize: 14, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
});
