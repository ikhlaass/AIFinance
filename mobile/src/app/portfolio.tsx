// @ts-nocheck
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, Alert } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { TrendingUp, Briefcase, CreditCard, Wallet, ArrowDownRight, Trash2, Gem, ReceiptText, ChevronLeft, Plus, Gauge, Building2, Car, Home, User, ShoppingBag, HandCoins } from 'lucide-react-native';
import api from '../api';
import { useAppTheme } from '../contexts/theme-context';
import ThemeToggle from '../components/theme-toggle';
import RecordYieldModal from '../components/RecordYieldModal';
import WithdrawAssetModal from '../components/WithdrawAssetModal';
import AddAssetModal from '../components/AddAssetModal';
import AddDebtModal from '../components/AddDebtModal';
import PayDebtModal from '../components/PayDebtModal';
import AmountText from '../components/AmountText';
import EmptyState from '../components/EmptyState';
import { formatRp } from '../utils/format';

export default function PortfolioScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const [assets, setAssets] = useState([]);
  const [debts, setDebts] = useState([]);
  const [installments, setInstallments] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState('assets');
  const [yieldAsset, setYieldAsset] = useState(null);
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [showAddDebt, setShowAddDebt] = useState(false);
  const [withdrawAsset, setWithdrawAsset] = useState(null);
  const [payDebt, setPayDebt] = useState(null);
  const [wallets, setWallets] = useState([]);

  const fetchData = async () => {
    try {
      const [aRes, dRes, iRes, wRes] = await Promise.all([
        api.get('/api/assets'),
        api.get('/api/debts'),
        api.get('/api/debts/installments?limit=10'),
        api.get('/api/wallets')
      ]);
      setAssets(Array.isArray(aRes.data) ? aRes.data : []);
      setDebts(Array.isArray(dRes.data) ? dRes.data : []);
      setInstallments(Array.isArray(iRes.data) ? iRes.data : []);
      setWallets(Array.isArray(wRes.data) ? wRes.data : []);
    } catch (err) {
      console.log('Portfolio error', err);
    }
  };

  useFocusEffect(useCallback(() => { fetchData(); }, []));
  const onRefresh = async () => { setRefreshing(true); await fetchData(); setRefreshing(false); };

  const deleteAsset = (asset) => {
    Alert.alert('Hapus Aset', `Yakin ingin menghapus "${asset.name}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus', style: 'destructive', onPress: async () => {
          try {
            await api.delete(`/api/assets/${asset.id}`);
            fetchData();
          } catch (err) {
            Alert.alert('Gagal', 'Tidak bisa menghapus aset.');
          }
        },
      },
    ]);
  };

  const totalPortfolio = assets.reduce((acc, a) => acc + Number(a.current_value || a.total_value || 0), 0);
  const totalMarket = assets.filter(a => a.type === 'market').reduce((acc, a) => acc + Number(a.current_value || a.total_value || 0), 0);
  const totalStatic = assets.filter(a => a.type !== 'market').reduce((acc, a) => acc + Number(a.total_value || 0), 0);
  const marketPct = totalPortfolio > 0 ? Math.min(100, (totalMarket / totalPortfolio) * 100) : 0;

  const totalDebt = debts.filter(d => d.status !== 'paid').reduce((s, d) => s + Number(d.remaining || 0), 0);
  const totalMonthly = debts.filter(d => d.status === 'active').reduce((s, d) => s + Number(d.monthly || 0), 0);
  const totalPaid = debts.reduce((s, d) => s + Number(d.paid || 0), 0);

  // Debt to Income Logic
  const incomeAverage = 15000000;
  const dtiRatio = (totalMonthly / incomeAverage) * 100;
  const healthStatus = dtiRatio < 20 ? 'Excellent' : dtiRatio < 35 ? 'Good' : dtiRatio < 50 ? 'Warning' : 'Danger';
  const healthColor = dtiRatio < 35 ? '#10B981' : dtiRatio < 50 ? '#F97316' : '#EF4444';

  const getDebtIcon = (type) => {
    switch(type) {
      case 'mortgage': return { Icon: Home, color: '#10B981', bg: '#10B98115' };
      case 'vehicle': return { Icon: Car, color: '#3B82F6', bg: '#3B82F615' };
      case 'credit-card': return { Icon: ShoppingBag, color: '#F43F5E', bg: '#F43F5E15' };
      case 'paylater': return { Icon: ShoppingBag, color: '#F97316', bg: '#F9731615' };
      case 'bank-loan': return { Icon: Building2, color: '#6366F1', bg: '#6366F115' };
      case 'personal': return { Icon: User, color: '#14B8A6', bg: '#14B8A615' };
      case 'business': return { Icon: Briefcase, color: '#06B6D4', bg: '#06B6D415' };
      default: return { Icon: HandCoins, color: '#6B7280', bg: '#6B728015' };
    }
  };


  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accentBlue} />}>

        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <TouchableOpacity onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <ChevronLeft color={colors.textPrimary} size={20} />
            </TouchableOpacity>
            <Text style={[styles.pageTitle, { color: colors.textPrimary }]}>Portfolio</Text>
          </View>
          <ThemeToggle />
        </View>

        {/* Tab Switcher */}
        <View style={[styles.tabRow, { backgroundColor: colors.surface, borderColor: colors.mode === 'dark' ? colors.surface : colors.border }, colors.cardShadow]}>
          {[{key:'assets',label:'Aset'}, {key:'debts',label:'Hutang'}].map(t => {
            const active = activeTab === t.key;
            return (
              <TouchableOpacity key={t.key} onPress={() => setActiveTab(t.key)}
                style={[styles.tab, active && { backgroundColor: colors.accentBlue }]}>
                <Text style={[styles.tabText, { color: colors.textMuted }, active && styles.tabTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {activeTab === 'assets' ? (
          <>
            {/* Portfolio Value */}
            <LinearGradient colors={colors.navyGradient} start={{x:0,y:0}} end={{x:1,y:1}} style={styles.portfolioCard}>
              <View style={styles.portfolioHeader}>
                <Text style={styles.badgeLabel}>TOTAL PORTOFOLIO</Text>
                <View style={styles.growBadge}>
                  <TrendingUp color="#4ADE80" size={11} />
                  <Text style={styles.growBadgeText}>GROWING</Text>
                </View>
              </View>
              <AmountText size={30} style={styles.portfolioValue}>{formatRp(totalPortfolio)}</AmountText>
              <View style={styles.progressTrack}>
                <View style={[styles.progressSegment, { width: `${marketPct}%`, backgroundColor: '#67E8F9' }]} />
                <View style={[styles.progressSegment, { width: `${100 - marketPct}%`, backgroundColor: '#FBBF24' }]} />
              </View>
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#67E8F9' }]} />
                  <Text style={styles.legendText}>Market {formatRp(totalMarket)}</Text>
                </View>
                <View style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: '#FBBF24' }]} />
                  <Text style={styles.legendText}>Static {formatRp(totalStatic)}</Text>
                </View>
              </View>
            </LinearGradient>

            {/* Asset Cards */}
            {assets.length === 0 ? (
              <EmptyState icon={Gem} title="Belum ada aset" />
            ) : (
              assets.map(asset => {
                const isMarket = asset.type === 'market';
                const currentVal = Number(asset.current_value || asset.total_value || 0);
                const costBasis = Number(asset.purchase_price || 0) * Number(asset.quantity || 1);
                const totalReturn = Number(asset.total_yield || 0);
                const roi = costBasis > 0 ? ((currentVal - costBasis + totalReturn) / costBasis) * 100 : 0;
                const isProfit = roi >= 0;
                const ticker = asset.ticker ? String(asset.ticker).toUpperCase().split('.')[0].split('-')[0].substring(0,6) : (asset.name || '').substring(0,3).toUpperCase();
                const typeColor = isMarket ? colors.accentBlue : colors.amber;
                const typeSoft = isMarket ? colors.accentBlueSoft : colors.amberSoft;

                return (
                  <View key={asset.id} style={[styles.assetCard, { backgroundColor: colors.surface, borderColor: colors.border }, colors.cardShadow]}>
                    <View style={styles.assetTop}>
                      <View style={styles.assetLeft}>
                        <View style={[styles.tickerPill, {backgroundColor: colors.chipBg}]}>
                          <Text style={[styles.tickerText, { color: colors.textPrimary }]}>{ticker}</Text>
                        </View>
                        <View style={[styles.typeBadge, {backgroundColor: typeSoft}]}>
                          <Text style={[styles.typeText, {color: typeColor}]}>{isMarket ? 'MARKET' : 'STATIC'}</Text>
                        </View>
                      </View>
                      <TouchableOpacity onPress={() => deleteAsset(asset)} hitSlop={{top:8,bottom:8,left:8,right:8}}>
                        <Trash2 color={colors.textMuted} size={16} />
                      </TouchableOpacity>
                    </View>
                    <Text style={[styles.assetName, { color: colors.textPrimary }]} numberOfLines={1}>{asset.name}</Text>
                    <Text style={[styles.assetBroker, { color: colors.textMuted }]}>{asset.broker || 'Personal'}</Text>
                    <View style={styles.assetBottom}>
                      <View>
                        <AmountText size={18} style={[styles.assetVal, { color: colors.textPrimary }]}>{formatRp(currentVal)}</AmountText>
                        <Text style={[styles.yieldText, { color: colors.textMuted }]}>{isMarket ? 'Unrealized' : 'Yield'}: {formatRp(totalReturn)}</Text>
                      </View>
                      <Text style={[styles.roiText, {color: isProfit ? colors.green : colors.red}]}>
                        {isProfit ? '+' : ''}{roi.toFixed(1)}%
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 16 }}>
                      <TouchableOpacity activeOpacity={0.8} onPress={() => setWithdrawAsset(asset)} style={[styles.catatBtn, { backgroundColor: (colors.rose || '#F43F5E') + '15', flex: 1, marginTop: 0 }]}>
                        <Text style={[styles.catatBtnText, { color: colors.rose || '#F43F5E' }]}>Tarik Modal</Text>
                      </TouchableOpacity>
                      <TouchableOpacity activeOpacity={0.8} onPress={() => setYieldAsset(asset)} style={[styles.catatBtn, { backgroundColor: colors.chipBg, flex: 1, marginTop: 0 }]}>
                        <Text style={[styles.catatBtnText, { color: colors.accentBlue }]}>Catat Hasil</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </>
        ) : (
          <>
            {/* DTI Gauge Card */}
            <View style={[styles.dtiCard, { backgroundColor: colors.surface, borderColor: colors.border }, colors.cardShadow]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                <Gauge size={14} color={healthColor} />
                <Text style={{ fontSize: 10, fontWeight: '800', textTransform: 'uppercase', color: colors.textMuted, marginLeft: 6, letterSpacing: 0.5 }}>Debt-to-Income Ratio</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                <Text style={{ fontSize: 32, fontWeight: '900', color: healthColor }}>{dtiRatio.toFixed(1)}%</Text>
                <View style={{ backgroundColor: healthColor + '15', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, marginLeft: 10 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: healthColor }}>{healthStatus}</Text>
                </View>
              </View>
              <Text style={{ fontSize: 11, color: colors.textMuted, lineHeight: 18 }}>
                Kamu menghabiskan <Text style={{ fontWeight: '800', color: colors.textPrimary }}>{formatRp(totalMonthly)}</Text> tiap bulan dari estimasimu.
                {dtiRatio > 35 && " Stop tambah hutang konsumtif baru!"}
              </Text>
              <View style={{ height: 6, backgroundColor: colors.border, borderRadius: 3, marginTop: 12, overflow: 'hidden' }}>
                <View style={{ height: '100%', backgroundColor: healthColor, width: `${Math.min(100, dtiRatio)}%` }} />
              </View>
            </View>

            {/* Debt Stats */}
            <View style={styles.debtStatsRow}>
              {[
                {label:'Sisa Hutang', value:formatRp(totalDebt), color:colors.red, bg:colors.redSoft},
                {label:'Cicilan/Bulan', value:formatRp(totalMonthly), color:colors.accentBlue, bg:colors.accentBlueSoft},
                {label:'Dibayar', value:formatRp(totalPaid), color:colors.green, bg:colors.greenSoft}
              ].map((s,i) => (
                <View key={i} style={[styles.debtStatCard, { backgroundColor: colors.surface, borderColor: colors.border }, colors.cardShadow]}>
                  <Text style={[styles.debtStatLabel, { color: colors.textMuted }]}>{s.label}</Text>
                  <AmountText size={14} style={[styles.debtStatVal,{color:s.color}]}>{s.value}</AmountText>
                </View>
              ))}
            </View>

            {/* Debt List */}
            {debts.filter(d => d.status === 'active').length === 0 ? (
              <EmptyState icon={ReceiptText} title="Belum ada hutang aktif" />
            ) : (
              debts.filter(d => d.status === 'active').map(debt => {
                const { Icon, color, bg } = getDebtIcon(debt.type);
                const progress = debt.principal > 0 ? Math.min(100, (debt.paid / (debt.principal + (debt.paid > debt.principal ? debt.paid - debt.principal : 0))) * 100) : 0;
                
                return (
                  <View key={debt.id} style={[styles.debtCard, { backgroundColor: colors.surface, borderColor: colors.border }, colors.cardShadow]}>
                    <View style={styles.debtTop}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
                          <Icon size={20} color={color} />
                        </View>
                        <View>
                          <Text style={[styles.debtName, { color: colors.textPrimary }]}>{debt.name}</Text>
                          <Text style={[styles.debtType, { color: colors.textMuted }]}>{debt.lenderName || (debt.type === 'credit-card' ? 'Kartu Kredit' : 'Pinjaman')} • {debt.status === 'paid' ? 'Lunas' : 'Aktif'}</Text>
                        </View>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={{ fontSize: 9, fontWeight: '800', color: colors.textMuted, textTransform: 'uppercase', marginBottom: 2 }}>Sisa Pokok</Text>
                        <Text style={[styles.debtPrincipal, { color: colors.textPrimary }]} numberOfLines={1}>{formatRp(debt.remaining)}</Text>
                      </View>
                    </View>
                    
                    <View style={[styles.debtDetails, { backgroundColor: colors.bg, borderColor: colors.border, borderWidth: 1 }]}>
                      <View style={styles.debtDetail}>
                        <Text style={[styles.debtDetailLabel, { color: colors.textMuted }]}>Cicilan / Bulan</Text>
                        <Text style={[styles.debtDetailVal, { color: colors.textPrimary }]}>{formatRp(debt.monthly)}</Text>
                      </View>
                      <View style={styles.debtDetail}>
                        <Text style={[styles.debtDetailLabel, { color: colors.textMuted }]}>Jatuh Tempo</Text>
                        <Text style={[styles.debtDetailVal, { color: '#F97316' }]}>Tgl {debt.dueDateDay || '?'}</Text>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
                      <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden' }}>
                        <View style={{ height: '100%', backgroundColor: colors.accentBlue, width: `${progress}%` }} />
                      </View>
                      <Text style={{ fontSize: 11, fontWeight: '800', color: colors.textMuted }}>{progress.toFixed(0)}%</Text>
                    </View>

                    {debt.status !== 'paid' && (
                      <TouchableOpacity 
                        activeOpacity={0.8} 
                        onPress={() => setPayDebt(debt)} 
                        style={[styles.catatBtn, { backgroundColor: colors.green + '15', marginTop: 16 }]}
                      >
                        <Text style={[styles.catatBtnText, { color: colors.green }]}>{debt.monthly > 0 ? 'Bayar Cicilan' : 'Bayar Hutang'}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })
            )}

            {/* Installment History */}
            {installments.length > 0 && (
              <>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, marginTop: 20, marginBottom: 12}]}>Riwayat Cicilan</Text>
                <View style={[styles.installBox, { backgroundColor: colors.surface, borderColor: colors.border }, colors.cardShadow]}>
                  {installments.map((item, i) => (
                    <View key={item.id || i} style={[styles.installItem, i < installments.length - 1 && [styles.installBorder, { borderBottomColor: colors.border }]]}>
                      <View>
                        <Text style={[styles.installName, { color: colors.textPrimary }]}>{item.debtName}</Text>
                        <Text style={[styles.installDate, { color: colors.textMuted }]}>{new Date(item.date).toLocaleDateString('id-ID')}</Text>
                      </View>
                      <Text style={[styles.installAmount, { color: colors.green }]}>{formatRp(item.amount)}</Text>
                    </View>
                  ))}
                </View>
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity 
        activeOpacity={0.85} 
        onPress={() => activeTab === 'assets' ? setShowAddAsset(true) : setShowAddDebt(true)} 
        style={[styles.fab, { backgroundColor: colors.accentBlue, shadowColor: colors.accentBlue }]}
      >
        <Plus color="#FFF" size={24} />
      </TouchableOpacity>

      <AddAssetModal visible={showAddAsset} onClose={() => setShowAddAsset(false)} onSaved={fetchData} />
      <AddDebtModal visible={showAddDebt} onClose={() => setShowAddDebt(false)} onSaved={fetchData} />
      <RecordYieldModal visible={!!yieldAsset} asset={yieldAsset} onClose={() => setYieldAsset(null)} onSaved={fetchData} />
      <WithdrawAssetModal visible={!!withdrawAsset} asset={withdrawAsset} onClose={() => setWithdrawAsset(null)} onSaved={fetchData} />
      <PayDebtModal visible={!!payDebt} debt={payDebt} wallets={wallets} onClose={() => setPayDebt(null)} onSaved={fetchData} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 20, paddingTop: 60, paddingBottom: 60 },
  fab: { position: 'absolute', bottom: 100, right: 20, width: 56, height: 56, borderRadius: 28, justifyContent: 'center', alignItems: 'center', shadowOffset: {width:0, height:6}, shadowOpacity: 0.3, shadowRadius: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  pageTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.3 },

  tabRow: { flexDirection: 'row', borderRadius: 14, padding: 4, marginBottom: 20, borderWidth: 1 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center' },
  tabText: { fontSize: 14, fontWeight: '700' },
  tabTextActive: { color: '#FFF' },

  portfolioCard: { borderRadius: 22, padding: 22, marginBottom: 16, shadowColor: '#1E3A8A', shadowOffset: {width:0,height:10}, shadowOpacity: 0.25, shadowRadius: 20 },
  portfolioHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  badgeLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '800', letterSpacing: 1.2 },
  growBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(74,222,128,0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  growBadgeText: { color: '#4ADE80', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  portfolioValue: { color: '#FFF', fontSize: 30, fontWeight: '800', letterSpacing: -0.5, marginBottom: 14 },
  progressTrack: { flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', marginBottom: 14 },
  progressSegment: { height: '100%' },
  legendRow: { flexDirection: 'row', justifyContent: 'space-between' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '600' },

  assetCard: { borderRadius: 18, padding: 16, marginBottom: 12, borderWidth: 1 },
  assetTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  assetLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tickerPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  tickerText: { fontSize: 11, fontWeight: '800' },
  assetName: { fontSize: 15, fontWeight: '700' },
  assetBroker: { fontSize: 12, fontWeight: '500', marginTop: 1, marginBottom: 12 },
  typeBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
  typeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.3 },
  assetBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 14 },
  assetVal: { fontSize: 18, fontWeight: '800' },
  roiText: { fontSize: 13, fontWeight: '800' },
  yieldText: { fontSize: 11, fontWeight: '500', marginTop: 4 },
  catatBtn: { paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  catatBtnText: { fontSize: 13, fontWeight: '700' },

  dtiCard: { borderRadius: 22, padding: 22, marginBottom: 16, borderWidth: 1 },
  
  debtStatsRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  debtStatCard: { flex: 1, borderRadius: 18, padding: 16, borderWidth: 1 },
  debtStatLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  debtStatVal: { fontSize: 16, fontWeight: '800' },

  debtCard: { borderRadius: 18, padding: 18, marginBottom: 16, borderWidth: 1 },
  debtTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  debtName: { fontSize: 15, fontWeight: '800' },
  debtType: { fontSize: 10, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 4 },
  debtPrincipal: { fontSize: 16, fontWeight: '800' },
  debtDetails: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12, borderRadius: 12 },
  debtDetail: { width: '47%' },
  debtDetailLabel: { fontSize: 9, fontWeight: '700', textTransform: 'uppercase', marginBottom: 2, letterSpacing: 0.5 },
  debtDetailVal: { fontSize: 13, fontWeight: '800' },

  sectionTitle: { fontSize: 16, fontWeight: '700' },
  installBox: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  installItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14 },
  installBorder: { borderBottomWidth: 1 },
  installName: { fontSize: 14, fontWeight: '600' },
  installDate: { fontSize: 11, fontWeight: '500', marginTop: 2 },
  installAmount: { fontSize: 14, fontWeight: '800' },
});
