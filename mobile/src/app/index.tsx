// @ts-nocheck
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUpRight, ArrowDownRight, Plus, Layers, ChevronRight, Receipt, Wallet as WalletIcon, Sparkles } from 'lucide-react-native';
import api from '../api';
import { useAppTheme } from '../contexts/theme-context';
import ThemeToggle from '../components/theme-toggle';
import AddTransactionModal from '../components/AddTransactionModal';
import AmountText from '../components/AmountText';
import EmptyState from '../components/EmptyState';
import { formatRp } from '../utils/format';

export default function DashboardScreen() {
  const { colors } = useAppTheme();
  const [data, setData] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddTx, setShowAddTx] = useState(false);
  const router = useRouter();

  const fetchAll = async () => {
    try {
      const [summaryRes, txRes] = await Promise.all([
        api.get('/api/dashboard/summary'),
        api.get('/api/transactions?limit=5'),
      ]);
      setData(summaryRes.data);
      setTransactions(Array.isArray(txRes.data) ? txRes.data : []);
    } catch (err) {
      console.log('Dashboard fetch error', err);
    }
  };

  useFocusEffect(useCallback(() => { fetchAll(); }, []));

  const onRefresh = async () => { setRefreshing(true); await fetchAll(); setRefreshing(false); };

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';

  if (!data) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.bg }]}>
        <LinearGradient colors={colors.navyGradient} style={styles.loadingDot} />
        <Text style={[styles.loadingText, { color: colors.textMuted }]}>Memuat Dashboard...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accentBlue} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <LinearGradient colors={colors.navyGradient} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.avatar}>
              <Text style={styles.avatarText}>A</Text>
            </LinearGradient>
            <View>
              <Text style={[styles.greeting, { color: colors.textPrimary }]}>{greeting}, Andi</Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>Ringkasan keuanganmu</Text>
            </View>
          </View>
          <ThemeToggle />
        </View>

        {/* Net Worth Card */}
        <LinearGradient colors={colors.navyGradient} start={{x:0,y:0}} end={{x:1,y:1}} style={[styles.netWorthCard, colors.cardShadow]}>
          <View style={styles.heroGlow} />
          <View style={styles.heroGlow2} />
          <View style={styles.netWorthHeader}>
            <Text style={styles.netWorthLabel}>TOTAL KEKAYAAN BERSIH</Text>
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          </View>
          <AmountText size={34} style={styles.netWorthValue}>{formatRp(data.net_worth)}</AmountText>
          <Text style={styles.netWorthCaption}>Cash + Nilai Aset Produktif</Text>
          <View style={styles.netWorthDivider} />
          <View style={styles.netWorthBottom}>
            <View style={styles.netWorthSub}>
              <Text style={styles.netWorthSubLabel}>SALDO DOMPET</Text>
              <AmountText size={16} style={styles.netWorthSubValue}>{formatRp(data.cash_balance)}</AmountText>
            </View>
            <View style={[styles.netWorthSub, {alignItems:'flex-end'}]}>
              <Text style={styles.netWorthSubLabel}>TOTAL ASET</Text>
              <AmountText size={16} style={styles.netWorthSubValue}>{formatRp(data.total_assets_val)}</AmountText>
            </View>
          </View>
        </LinearGradient>

        {/* Quick Actions */}
        <View style={styles.quickRow}>
          {[
            { label: 'Tambah', icon: Plus, onPress: () => setShowAddTx(true) },
            { label: 'Aset', icon: Layers, onPress: () => router.push('/portfolio') },
            { label: 'Dompet', icon: WalletIcon, onPress: () => router.push('/wallets') },
            { label: 'AI Chat', icon: Sparkles, onPress: () => router.push('/chat') },
          ].map((a, i) => (
            <TouchableOpacity key={i} activeOpacity={0.8} onPress={a.onPress} style={styles.quickItem}>
              <View style={[styles.quickIcon, { backgroundColor: colors.accentBlueSoft }]}>
                <a.icon color={colors.accentBlue} size={20} />
              </View>
              <Text style={[styles.quickLabel, { color: colors.textSecondary }]}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Income / Expense */}
        <View style={styles.flowRow}>
          {[
            { label: 'PEMASUKAN', value: data.income, icon: ArrowUpRight, color: colors.green, bg: colors.greenSoft },
            { label: 'PENGELUARAN', value: data.expense, icon: ArrowDownRight, color: colors.red, bg: colors.redSoft },
          ].map((item, i) => (
            <View key={i} style={[styles.flowCard, { backgroundColor: colors.surface, borderColor: colors.border }, colors.cardShadow]}>
              <View style={[styles.flowIcon, {backgroundColor: item.bg}]}>
                <item.icon color={item.color} size={20} />
              </View>
              <Text style={[styles.flowLabel, { color: colors.textMuted }]}>{item.label}</Text>
              <AmountText size={16} style={[styles.flowValue, {color: item.color}]}>{formatRp(item.value)}</AmountText>
            </View>
          ))}
        </View>

        {/* Recent Transactions */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Transaksi Terbaru</Text>
          <TouchableOpacity onPress={() => router.push('/wallets')} style={styles.seeAllRow}>
            <Text style={[styles.seeAllBtn, { color: colors.accentBlue }]}>Lihat Semua</Text>
            <ChevronRight color={colors.accentBlue} size={14} />
          </TouchableOpacity>
        </View>
        {transactions.length === 0 ? (
          <EmptyState icon={Receipt} title="Belum ada transaksi" />
        ) : (
          <View style={styles.txList}>
            {transactions.map((t, i) => (
              <View key={t.id || i} style={[styles.txItem, { backgroundColor: colors.surface, borderColor: colors.border }, colors.cardShadow]}>
                <View style={[styles.txIcon, {backgroundColor: t.type === 'income' ? colors.greenSoft : colors.redSoft}]}>
                  {t.type === 'income' ? <ArrowUpRight color={colors.green} size={18} /> : <ArrowDownRight color={colors.red} size={18} />}
                </View>
                <View style={styles.txInfo}>
                  <Text style={[styles.txDesc, { color: colors.textPrimary }]} numberOfLines={1}>{t.description || t.category || 'Tanpa deskripsi'}</Text>
                  <Text style={[styles.txMeta, { color: colors.textMuted }]}>{t.category || 'Umum'} • {t.wallet_name || 'Cash'}</Text>
                </View>
                <Text style={[styles.txAmount, {color: t.type === 'income' ? colors.green : colors.red}]} numberOfLines={1}>
                  {t.type === 'income' ? '+' : '-'}{formatRp(t.amount).replace('Rp ', '')}
                </Text>
              </View>
            ))}
          </View>
        )}

      </ScrollView>

      <AddTransactionModal visible={showAddTx} onClose={() => setShowAddTx(false)} onSaved={fetchAll} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20, paddingTop: 60, paddingBottom: 120 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingDot: { width: 40, height: 40, borderRadius: 20 },
  loadingText: { marginTop: 12, fontSize: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 46, height: 46, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#FFF', fontSize: 20, fontWeight: '900' },
  greeting: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { fontSize: 13, marginTop: 2 },

  // Net Worth
  netWorthCard: { borderRadius: 26, padding: 24, marginBottom: 18, overflow: 'hidden' },
  heroGlow: { position: 'absolute', top: -50, right: -30, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(255,255,255,0.16)' },
  heroGlow2: { position: 'absolute', bottom: -70, left: -40, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(56,224,245,0.18)' },
  netWorthHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  netWorthLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  livePill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#6EE7B7' },
  liveText: { color: '#FFF', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  netWorthValue: { color: '#FFF', fontSize: 34, fontWeight: '900', letterSpacing: -0.5, marginBottom: 4 },
  netWorthCaption: { color: 'rgba(255,255,255,0.72)', fontSize: 12, fontWeight: '500', marginBottom: 18 },
  netWorthDivider: { height: 1, backgroundColor: 'rgba(255,255,255,0.18)', marginBottom: 16 },
  netWorthBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  netWorthSub: { flex: 1 },
  netWorthSubLabel: { color: 'rgba(255,255,255,0.62)', fontSize: 10, fontWeight: '700', letterSpacing: 0.5, marginBottom: 4 },
  netWorthSubValue: { color: '#FFF', fontSize: 16, fontWeight: '800' },

  // Quick Actions
  quickRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  quickItem: { flex: 1, alignItems: 'center', gap: 8 },
  quickIcon: { width: 52, height: 52, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  quickLabel: { fontSize: 12, fontWeight: '700' },

  // Flow Cards
  flowRow: { flexDirection: 'row', gap: 12, marginBottom: 24 },
  flowCard: { flex: 1, borderRadius: 20, padding: 16, borderWidth: 1 },
  flowIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  flowLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, marginBottom: 4 },
  flowValue: { fontSize: 16, fontWeight: '800' },

  // Section
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  seeAllRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllBtn: { fontSize: 13, fontWeight: '600' },

  // Transactions
  txList: { gap: 10 },
  txItem: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12, borderRadius: 18, borderWidth: 1 },
  txIcon: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  txInfo: { flex: 1 },
  txDesc: { fontSize: 14, fontWeight: '600' },
  txMeta: { fontSize: 11, fontWeight: '500', marginTop: 2 },
  txAmount: { fontSize: 14, fontWeight: '800' },
});
