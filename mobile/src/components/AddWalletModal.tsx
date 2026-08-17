// @ts-nocheck
import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { X } from 'lucide-react-native';
import { useAppTheme } from '../contexts/theme-context';
import api from '../api';

export default function AddWalletModal({ visible, onClose, onSaved }) {
  const { colors } = useAppTheme();
  const [name, setName] = useState('');
  const [balance, setBalance] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setName('');
      setBalance('');
    }
  }, [visible]);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Lengkapi data', 'Nama dompet wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/api/wallets', { name: name.trim(), balance: parseFloat(balance) || 0 });
      onSaved && onSaved();
      onClose();
    } catch (err) {
      Alert.alert('Gagal', 'Tidak bisa menambah dompet. Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: colors.overlay }]}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, colors.cardShadow]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Tambah Dompet</Text>
            <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.surfaceAlt }]}>
              <X color={colors.textMuted} size={18} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.label, { color: colors.textMuted }]}>Nama Dompet</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.textPrimary, borderColor: colors.border }]}
            placeholder="Cth: BCA Utama, GoPay"
            placeholderTextColor={colors.textMuted}
            value={name}
            onChangeText={setName}
          />

          <Text style={[styles.label, { color: colors.textMuted }]}>Saldo Awal (Rp)</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.textPrimary, borderColor: colors.border }]}
            placeholder="0"
            placeholderTextColor={colors.textMuted}
            keyboardType="numeric"
            value={balance}
            onChangeText={setBalance}
          />

          <TouchableOpacity onPress={handleSave} disabled={saving} style={[styles.saveBtn, { backgroundColor: colors.accentBlue }]}>
            {saving ? <ActivityIndicator color="#FFF" /> : <Text style={styles.saveBtnText}>Simpan Dompet</Text>}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 380, borderRadius: 22, borderWidth: 1, padding: 22 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  title: { fontSize: 16, fontWeight: '800' },
  closeBtn: { width: 32, height: 32, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  label: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  input: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 14, fontSize: 14, fontWeight: '600', marginBottom: 16 },
  saveBtn: { paddingVertical: 15, borderRadius: 16, alignItems: 'center' },
  saveBtnText: { color: '#FFF', fontSize: 14, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
});
