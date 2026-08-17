// @ts-nocheck
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, Alert } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Plus, ArrowUpRight, ArrowDownRight, Trash2, Wallet as WalletIcon, Receipt, ChevronLeft } from 'lucide-react-native';
import api from '../api';
import { useAppTheme } from '../contexts/theme-context';
import ThemeToggle from '../components/theme-toggle';
import AddTransactionModal from '../components/AddTransactionModal';
import AddWalletModal from '../components/AddWalletModal';
import EmptyState from '../components/EmptyState';
import { formatRp } from '../utils/format';

export default function WalletsScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const [wallets, setWallets] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');
  const [showAddTx, setShowAddTx] = useState(false);
  const [showAddWallet, setShowAddWallet] = useState(false);

  const fetchData = async () => {
    try {
      const [wRes, tRes] = await Promise.all([
        api.get('/api/wallets'),
        api.get('/api/transactions?limit=50'),
      ]);
      setWallets(Array.isArray(wRes.data) ? wRes.data : []);
      setTransactions(Array.isArray(tRes.data) ? tRes.data : []);
    } catch (err) {
      console.log('Wallets error', err);
    }
  };

  useFocusEffect(useCallback(() => { fetchData(); }, []));

  const onRefresh = async () => { setRefreshing(true); await fetchData(); setRefreshing(false); };

  const deleteTx = (id) => {
    Alert.alert('Hapus Transaksi', 'Yakin ingin menghapus transaksi ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus', style: 'destructive', onPress: async () => {
          try {
            await api.delete(`/api/transactions/${id}`);
            fetchData();
          } catch (err) {
            Alert.alert('Gagal', 'Tidak bisa menghapus transaksi.');
          }
        },
      },
    ]);
  };

  const filtered = transactions.filter(t => {
    if (activeFilter === 'income') return t.type === 'income';
    if (activeFilter === 'expense') return t.type === 'expense';
    return true;
  });

  const grouped = {};
  filtered.forEach(t => {
    const d = new Date(t.date);
    const key = d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    if (!grouped[key]) grouped[key] = { items: [], total: 0 };
    grouped[key].items.push(t);
    grouped[key].total += t.type === 'income' ? Number(t.amount) : -Number(t.amount);
  });

  const totalBalance = wallets.reduce((sum, w) => sum + Number(w.balance || 0), 0);

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accentBlue} />}>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <ChevronLeft color={colors.textPrimary} size={20} />
            </TouchableOpacity>
            <Text style={[styles.title, { color: colors.textPrimary }]}>Dompet Saya</Text>
          </View>
          <View style={styles.headerActions}>
            <TouchableOpacity onPress={() => setShowAddWallet(true)} style={[styles.iconBtn, { backgroundColor: colors.accentBlueSoft, borderColor: colors.accentBlueSoft }]}>
              <Plus color={colors.accentBlue} size={18} />
            </TouchableOpacity>
            <ThemeToggle />
          </View>
        </View>

        {/* Total Balance Hero */}
        <LinearGradient colors={colors.navyGradient} start={{x:0,y:0}} end={{x:1,y:1}} style={[styles.heroCard, colors.cardShadow]}>
          <View style={styles.heroGlow} />
          <Text style={styles.heroLabel}>TOTAL SALDO SEMUA DOMPET</Text>
          <Text style={styles.heroValue}>{formatRp(totalBalance)}</Text>
          <Text style={styles.heroSub}>{wallets.length} dompet aktif</Text>
        </LinearGradient>

        {/* Wallet Cards */}
        {wallets.length === 0 ? (
          <EmptyState icon={WalletIcon} title="Belum ada dompet. Tambahkan satu." style={{ marginBottom: 20 }} />
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.walletScroll}>
            {wallets.map((w, i) => (
              <LinearGradient
                key={w.id}
                colors={i % 2 === 0 ? colors.gradientBlue : colors.gradientPurple}
                start={{x:0,y:0}} end={{x:1,y:1}}
                style={styles.walletCard}
              >
                <WalletIcon color="rgba(255,255,255,0.7)" size={18} />
                <Text style={styles.walletName} numberOfLines={1}>{w.name}</Text>
                <Text style={[styles.walletBalance, Number(w.balance) < 0 && { color: '#FECACA' }]}>{formatRp(w.balance)}</Text>
              </LinearGradient>
            ))}
          </ScrollView>
        )}

        {/* Filter Chips */}
        <View style={styles.filterRow}>
          {[{key:'all',label:'Semua'}, {key:'income',label:'Pemasukan'}, {key:'expense',label:'Pengeluaran'}].map(f => {
            const active = activeFilter === f.key;
            return (
              <TouchableOpacity key={f.key} onPress={() => setActiveFilter(f.key)}
                style={[
                  styles.chip,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  active && { backgroundColor: colors.accentBlue, borderColor: colors.accentBlue },
                ]}>
                <Text style={[styles.chipText, { color: colors.textMuted }, active && styles.chipTextActive]}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Grouped Transactions */}
        {Object.entries(grouped).length === 0 ? (
          <EmptyState icon={Receipt} title="Belum ada transaksi" />
        ) : (
          Object.entries(grouped).map(([date, group]) => (
            <View key={date} style={styles.dateGroup}>
              <View style={styles.dateHeader}>
                <Text style={[styles.dateText, { color: colors.textSecondary }]}>{date}</Text>
                <Text style={[styles.dateTotal, {color: group.total >= 0 ? colors.green : colors.red}]}>
                  {group.total >= 0 ? '+' : ''}{formatRp(group.total)}
                </Text>
              </View>
              <View style={styles.txList}>
                {group.items.map((t, i) => (
                  <View key={t.id || i} style={[styles.txItem, { backgroundColor: colors.surface, borderColor: colors.border }, colors.cardShadow]}>
                    <View style={[styles.txIcon, {backgroundColor: t.type === 'income' ? colors.greenSoft : colors.redSoft}]}>
                      {t.type === 'income' ? <ArrowUpRight color={colors.green} size={18} /> : <ArrowDownRight color={colors.red} size={18} />}
                    </View>
                    <View style={styles.txInfo}>
                      <Text style={[styles.txDesc, { color: colors.textPrimary }]} numberOfLines={1}>{t.description || 'Tanpa deskripsi'}</Text>
                      <Text style={[styles.txMeta, { color: colors.textMuted }]}>{t.category || 'Umum'} • {t.wallet_name || 'Cash'}</Text>
                    </View>
                    <Text style={[styles.txAmount, {color: t.type === 'income' ? colors.green : colors.red}]} numberOfLines={1}>
                      {t.type === 'income' ? '+' : '-'}{formatRp(t.amount).replace('Rp ', '')}
                    </Text>
                    <TouchableOpacity onPress={() => deleteTx(t.id)} style={styles.deleteBtn} hitSlop={{top:8,bottom:8,left:8,right:8}}>
                      <Trash2 color={colors.textMuted} size={16} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <TouchableOpacity activeOpacity={0.85} onPress={() => setShowAddTx(true)} style={[styles.fab, { backgroundColor: colors.accentBlue, shadowColor: colors.accentBlue }]}>
        <Plus color="#FFF" size={24} />
      </TouchableOpacity>

      <AddTransactionModal visible={showAddTx} onClose={() => setShowAddTx(false)} onSaved={fetchData} />
      <AddWalletModal visible={showAddWallet} onClose={() => setShowAddWallet(false)} onSaved={fetchData} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20, paddingTop: 60, paddingBottom: 120 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },
  headerActions: { flexDirection: 'row', gap: 10 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },

  heroCard: { borderRadius: 24, padding: 22, marginBottom: 20, overflow: 'hidden' },
  heroGlow: { position: 'absolute', top: -40, right: -30, width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.15)' },
  heroLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  heroValue: { color: '#FFF', fontSize: 30, fontWeight: '900', letterSpacing: -0.5, marginTop: 8 },
  heroSub: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600', marginTop: 6 },

  walletScroll: { gap: 12, paddingRight: 20, marginBottom: 20 },
  walletCard: { width: 190, borderRadius: 18, padding: 16 },
  walletName: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 10, marginBottom: 8, color: 'rgba(255,255,255,0.8)' },
  walletBalance: { fontSize: 16, fontWeight: '800', color: '#FFF' },

  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 20 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1 },
  chipText: { fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#FFF' },

  dateGroup: { marginBottom: 20 },
  dateHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, paddingHorizontal: 4 },
  dateText: { fontSize: 12, fontWeight: '700' },
  dateTotal: { fontSize: 12, fontWeight: '700' },

  txList: { gap: 10 },
  txItem: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 10, borderRadius: 18, borderWidth: 1 },
  txIcon: { width: 36, height: 36, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  txInfo: { flex: 1 },
  txDesc: { fontSize: 14, fontWeight: '600' },
  txMeta: { fontSize: 11, fontWeight: '500', marginTop: 2 },
  txAmount: { fontSize: 14, fontWeight: '800' },
  deleteBtn: { padding: 4 },

  fab: { position: 'absolute', right: 20, bottom: 102, width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', shadowOffset:{width:0,height:6}, shadowOpacity: 0.35, shadowRadius: 12, elevation: 6 },
});
