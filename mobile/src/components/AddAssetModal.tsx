// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform, Alert, ScrollView, Dimensions } from 'react-native';
import { X, Search, RefreshCw, MapPin } from 'lucide-react-native';
import { useAppTheme } from '../contexts/theme-context';
import api from '../api';
import { formatRp } from '../utils/format';

const ACCENT = '#5B4CF7';
const { width: SCREEN_W } = Dimensions.get('window');

const MANUAL_CATEGORIES = [
  { key: 'Properti', icon: '🏠' },
  { key: 'Kendaraan', icon: '🚗' },
  { key: 'Emas Fisik', icon: '🪙' },
  { key: 'Elektronik', icon: '📱' },
  { key: 'Perhiasan', icon: '💍' },
  { key: 'Koleksi', icon: '🎨' },
  { key: 'Lainnya', icon: '📦' },
];

export default function AddAssetModal({ visible, onClose, onSaved }) {
  const { colors } = useAppTheme();
  const [loading, setLoading] = useState(false);
  const [wallets, setWallets] = useState([]);

  // Price Source
  const [priceSource, setPriceSource] = useState('api'); // 'api' | 'manual'

  // Shared fields
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [broker, setBroker] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().split('T')[0]);
  const [walletId, setWalletId] = useState('');

  // API tab fields
  const [ticker, setTicker] = useState('');
  const [tickerSuggestions, setTickerSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedInfo, setSelectedInfo] = useState(null);

  // Manual tab fields
  const [category, setCategory] = useState('Lainnya');
  const [estimatedValue, setEstimatedValue] = useState('');
  const [location, setLocation] = useState('');

  useEffect(() => {
    if (visible) {
      api.get('/api/wallets').then(res => setWallets(Array.isArray(res.data) ? res.data : [])).catch(() => {});
    }
  }, [visible]);

  // Ticker autocomplete
  useEffect(() => {
    if (priceSource !== 'api') return;
    const keyword = ticker.trim();
    if (!keyword) {
      setTickerSuggestions([]); setShowSuggestions(false); setIsSearching(false);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await api.get(`/api/market/suggest?q=${encodeURIComponent(keyword)}`);
        if (cancelled) return;
        if (Array.isArray(res.data)) { setTickerSuggestions(res.data); setShowSuggestions(true); }
        else { setTickerSuggestions([]); setShowSuggestions(false); }
      } catch {
        if (!cancelled) { setTickerSuggestions([]); setShowSuggestions(false); }
      } finally {
        if (!cancelled) setIsSearching(false);
      }
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [ticker, priceSource]);

  const resetForm = () => {
    setPriceSource('api');
    setName(''); setQuantity('1'); setPurchasePrice(''); setBroker('');
    setTxDate(new Date().toISOString().split('T')[0]); setWalletId('');
    setTicker(''); setTickerSuggestions([]); setShowSuggestions(false); setSelectedInfo(null);
    setCategory('Lainnya'); setEstimatedValue(''); setLocation('');
  };

  const handleSave = async () => {
    const isApi = priceSource === 'api';
    const qtyNum = parseFloat(quantity) || 1;
    const priceNum = parseFloat(purchasePrice) || 0;
    const estNum = parseFloat(estimatedValue) || 0;

    if (isApi) {
      if (!ticker.trim()) return Alert.alert('Error', 'Pilih ticker aset terlebih dahulu');
      if (priceNum <= 0) return Alert.alert('Error', 'Harga beli per unit harus diisi');
    } else {
      if (!name.trim()) return Alert.alert('Error', 'Nama aset wajib diisi');
      if (priceNum <= 0) return Alert.alert('Error', 'Harga beli harus diisi');
      if (estNum <= 0) return Alert.alert('Error', 'Estimasi nilai saat ini harus diisi');
    }

    setLoading(true);
    try {
      await api.post('/api/assets', {
        type: isApi ? 'market' : 'custom',
        ticker: isApi ? ticker.trim() : null,
        name: name.trim() || ticker.trim().toUpperCase() || 'Portfolio Item',
        quantity: qtyNum,
        purchase_price: priceNum,
        total_value: isApi ? priceNum * qtyNum : estNum,
        broker,
        wallet_id: walletId ? parseInt(walletId, 10) : null,
        transaction_date: txDate,
      });
      onSaved();
      onClose();
      resetForm();
    } catch (err) {
      Alert.alert('Gagal', 'Tidak dapat menyimpan aset');
    } finally {
      setLoading(false);
    }
  };

  // Summary calculations
  const apiQty = parseFloat(quantity) || 0;
  const apiPrice = parseFloat(purchasePrice) || 0;
  const apiTotal = apiQty * apiPrice;

  const manualQty = parseFloat(quantity) || 1;
  const manualBuyTotal = (parseFloat(purchasePrice) || 0) * manualQty;
  const manualEst = parseFloat(estimatedValue) || 0;
  const manualDiff = manualEst - manualBuyTotal;
  const manualPct = manualBuyTotal > 0 ? (manualDiff / manualBuyTotal) * 100 : 0;
  const manualIsProfit = manualDiff >= 0;

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.modalBg}>
        <View style={[s.container, { backgroundColor: colors.surface }]}>
          {/* Header */}
          <View style={[s.header, { borderBottomColor: colors.border }]}>
            <View>
              <Text style={[s.title, { color: colors.textPrimary }]}>Tambah Aset</Text>
              <Text style={[s.subtitle, { color: colors.textMuted }]}>Pilih sumber harga</Text>
            </View>
            <TouchableOpacity onPress={() => { onClose(); resetForm(); }}>
              <X color={colors.textMuted} size={24} />
            </TouchableOpacity>
          </View>

          <ScrollView style={s.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Tab Switcher */}
            <View style={[s.tabRow, { backgroundColor: colors.mode === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)', borderColor: colors.border }]}>
              <TouchableOpacity onPress={() => { setPriceSource('api'); setTicker(''); setName(''); setSelectedInfo(null); }}
                style={[s.tab, priceSource === 'api' && s.tabActive]}>
                <RefreshCw color={priceSource === 'api' ? '#FFF' : colors.textMuted} size={14} />
                <Text style={[s.tabText, { color: colors.textMuted }, priceSource === 'api' && s.tabTextActive]}>Harga Otomatis</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => { setPriceSource('manual'); setTicker(''); setSelectedInfo(null); }}
                style={[s.tab, priceSource === 'manual' && s.tabActive]}>
                <MapPin color={priceSource === 'manual' ? '#FFF' : colors.textMuted} size={14} />
                <Text style={[s.tabText, { color: colors.textMuted }, priceSource === 'manual' && s.tabTextActive]}>Harga Manual</Text>
              </TouchableOpacity>
            </View>

            {priceSource === 'api' ? (
              /* ========== TAB API ========== */
              <>
                {/* Search */}
                <Text style={[s.label, { color: colors.textMuted }]}>Cari Saham, Crypto, Reksadana, ETF...</Text>
                <View style={[s.searchWrap, { backgroundColor: colors.bg, borderColor: colors.border }]}>
                  <Search color={colors.textMuted} size={16} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[s.searchInput, { color: colors.textPrimary }]}
                    placeholder="Ketik BBCA, Bitcoin, Gold..."
                    placeholderTextColor={colors.textMuted}
                    value={ticker}
                    autoCapitalize="characters"
                    onChangeText={t => { setTicker(t); setSelectedInfo(null); }}
                  />
                </View>

                {/* Suggestions */}
                {showSuggestions && (
                  <View style={[s.suggestBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    {isSearching ? (
                      <ActivityIndicator style={{ padding: 12 }} color={ACCENT} />
                    ) : tickerSuggestions.length === 0 ? (
                      <Text style={{ padding: 12, color: colors.textMuted, fontSize: 12 }}>Tidak ditemukan</Text>
                    ) : (
                      tickerSuggestions.map((item, idx) => (
                        <TouchableOpacity key={idx} style={[s.suggestItem, idx < tickerSuggestions.length - 1 && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}
                          onPress={() => {
                            const sym = String(item.symbol || '').toUpperCase();
                            setTicker(sym);
                            if (!name.trim() && item.name) setName(item.name);
                            setSelectedInfo({ symbol: sym, name: item.name, exchange: item.exchange || 'Market' });
                            setShowSuggestions(false);
                          }}>
                          <View style={[s.suggestIcon, { backgroundColor: ACCENT + '15' }]}>
                            <Text style={{ fontSize: 10, fontWeight: '800', color: ACCENT }}>{String(item.symbol).substring(0, 3)}</Text>
                          </View>
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.textPrimary }} numberOfLines={1}>{item.symbol}</Text>
                            <Text style={{ fontSize: 11, color: colors.textMuted }} numberOfLines={1}>{item.name}</Text>
                          </View>
                          <View style={[s.exchBadge, { backgroundColor: ACCENT + '15' }]}>
                            <Text style={{ fontSize: 9, fontWeight: '800', color: ACCENT }}>{item.exchange || 'Market'}</Text>
                          </View>
                        </TouchableOpacity>
                      ))
                    )}
                  </View>
                )}

                {/* Asset Info Card */}
                {selectedInfo && (
                  <View style={[s.infoCard, { backgroundColor: ACCENT + '08', borderColor: ACCENT + '20' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
                      <View style={[s.infoIcon, { backgroundColor: ACCENT + '15' }]}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: ACCENT }}>{String(selectedInfo.symbol).substring(0, 4)}</Text>
                      </View>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={{ fontSize: 14, fontWeight: '800', color: colors.textPrimary }}>{selectedInfo.symbol}</Text>
                        <Text style={{ fontSize: 11, color: colors.textMuted }}>{selectedInfo.name}</Text>
                      </View>
                      <View style={[s.exchBadge, { backgroundColor: ACCENT + '15' }]}>
                        <Text style={{ fontSize: 9, fontWeight: '800', color: ACCENT }}>{selectedInfo.exchange}</Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#4ADE80', marginRight: 6 }} />
                      <Text style={{ fontSize: 10, fontWeight: '600', color: '#4ADE80' }}>Harga update otomatis mengikuti pasar</Text>
                    </View>
                  </View>
                )}

                {/* Nama Aset */}
                <Text style={[s.label, { color: colors.textMuted }]}>Nama Aset</Text>
                <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]}
                  placeholder="Otomatis terisi, atau ubah manual" placeholderTextColor={colors.textMuted}
                  value={name} onChangeText={setName} />

                {/* Jumlah + Harga Beli */}
                <View style={s.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.label, { color: colors.textMuted }]}>Jumlah</Text>
                    <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]}
                      placeholder="1" keyboardType="numeric" placeholderTextColor={colors.textMuted}
                      value={quantity} onChangeText={setQuantity} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.label, { color: colors.textMuted }]}>Harga Beli / Unit</Text>
                    <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]}
                      placeholder="Per unit" keyboardType="numeric" placeholderTextColor={colors.textMuted}
                      value={purchasePrice} onChangeText={setPurchasePrice} />
                  </View>
                </View>

                {/* Tanggal + Broker */}
                <View style={s.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.label, { color: colors.textMuted }]}>Tanggal Beli</Text>
                    <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]}
                      placeholder="YYYY-MM-DD" placeholderTextColor={colors.textMuted}
                      value={txDate} onChangeText={setTxDate} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.label, { color: colors.textMuted }]}>Broker (Opsional)</Text>
                    <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]}
                      placeholder="Stockbit..." placeholderTextColor={colors.textMuted}
                      value={broker} onChangeText={setBroker} />
                  </View>
                </View>

                {/* Wallet */}
                <Text style={[s.label, { color: colors.textMuted }]}>Sumber Dana (Opsional)</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[s.chipRow, { borderColor: colors.border }]}>
                  <TouchableOpacity onPress={() => setWalletId('')} style={[s.chip, !walletId && s.chipActive]}>
                    <Text style={[s.chipText, !walletId ? { color: '#FFF' } : { color: colors.textMuted }]}>Tidak Dipotong</Text>
                  </TouchableOpacity>
                  {wallets.map(w => (
                    <TouchableOpacity key={w.id} onPress={() => setWalletId(String(w.id))} style={[s.chip, walletId === String(w.id) && s.chipActive]}>
                      <Text style={[s.chipText, walletId === String(w.id) ? { color: '#FFF' } : { color: colors.textMuted }]}>{w.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Summary */}
                {(apiQty > 0 && apiPrice > 0) && (
                  <View style={[s.summaryCard, { backgroundColor: colors.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)', borderColor: colors.border }]}>
                    <Text style={[s.summaryTitle, { color: colors.textMuted }]}>RINGKASAN PEMBELIAN</Text>
                    <View style={s.summaryRow}><Text style={[s.summaryLabel, { color: colors.textMuted }]}>Total Modal</Text><Text style={[s.summaryVal, { color: colors.textPrimary }]}>{formatRp(apiTotal)}</Text></View>
                    <View style={s.summaryRow}><Text style={[s.summaryLabel, { color: colors.textMuted }]}>Jumlah Unit</Text><Text style={[s.summaryVal, { color: colors.textPrimary }]}>{apiQty}</Text></View>
                    <View style={[s.summaryFooter, { borderTopColor: colors.border }]}>
                      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: ACCENT, marginRight: 6 }} />
                      <Text style={{ fontSize: 10, fontWeight: '600', color: ACCENT }}>Nilai terus diperbarui otomatis</Text>
                    </View>
                  </View>
                )}
              </>
            ) : (
              /* ========== TAB MANUAL ========== */
              <>
                {/* Category Chips */}
                <Text style={[s.label, { color: colors.textMuted }]}>Kategori Aset</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }} contentContainerStyle={{ gap: 8 }}>
                  {MANUAL_CATEGORIES.map(cat => (
                    <TouchableOpacity key={cat.key} onPress={() => setCategory(cat.key)}
                      style={[s.catChip, { borderColor: colors.border }, category === cat.key && s.catChipActive]}>
                      <Text style={s.catIcon}>{cat.icon}</Text>
                      <Text style={[s.catText, { color: colors.textMuted }, category === cat.key && { color: '#FFF' }]}>{cat.key}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Nama Aset */}
                <Text style={[s.label, { color: colors.textMuted }]}>Nama Aset *</Text>
                <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]}
                  placeholder="Rumah Bandung / Toyota Avanza 2020" placeholderTextColor={colors.textMuted}
                  value={name} onChangeText={setName} />

                {/* Jumlah + Harga Beli */}
                <View style={s.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.label, { color: colors.textMuted }]}>Jumlah</Text>
                    <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]}
                      placeholder="1" keyboardType="numeric" placeholderTextColor={colors.textMuted}
                      value={quantity} onChangeText={setQuantity} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.label, { color: colors.textMuted }]}>Harga Beli (Rp)</Text>
                    <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]}
                      placeholder="Saat beli" keyboardType="numeric" placeholderTextColor={colors.textMuted}
                      value={purchasePrice} onChangeText={setPurchasePrice} />
                  </View>
                </View>

                {/* Estimasi Nilai */}
                <Text style={[s.label, { color: colors.textMuted }]}>Estimasi Nilai Saat Ini (Rp) *</Text>
                <TextInput style={[s.input, s.inputLarge, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]}
                  placeholder="Berapa nilainya sekarang?" keyboardType="numeric" placeholderTextColor={colors.textMuted}
                  value={estimatedValue} onChangeText={setEstimatedValue} />

                {/* Tanggal + Lokasi */}
                <View style={s.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.label, { color: colors.textMuted }]}>Tanggal Beli</Text>
                    <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]}
                      placeholder="YYYY-MM-DD" placeholderTextColor={colors.textMuted}
                      value={txDate} onChangeText={setTxDate} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.label, { color: colors.textMuted }]}>Lokasi (Opsional)</Text>
                    <TextInput style={[s.input, { backgroundColor: colors.bg, color: colors.textPrimary, borderColor: colors.border }]}
                      placeholder="Bandung..." placeholderTextColor={colors.textMuted}
                      value={location} onChangeText={setLocation} />
                  </View>
                </View>

                {/* Wallet */}
                <Text style={[s.label, { color: colors.textMuted }]}>Sumber Dana (Opsional)</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[s.chipRow, { borderColor: colors.border }]}>
                  <TouchableOpacity onPress={() => setWalletId('')} style={[s.chip, !walletId && s.chipActive]}>
                    <Text style={[s.chipText, !walletId ? { color: '#FFF' } : { color: colors.textMuted }]}>Tidak Dipotong</Text>
                  </TouchableOpacity>
                  {wallets.map(w => (
                    <TouchableOpacity key={w.id} onPress={() => setWalletId(String(w.id))} style={[s.chip, walletId === String(w.id) && s.chipActive]}>
                      <Text style={[s.chipText, walletId === String(w.id) ? { color: '#FFF' } : { color: colors.textMuted }]}>{w.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>

                {/* Summary */}
                {(manualBuyTotal > 0 && manualEst > 0) && (
                  <View style={[s.summaryCard, { backgroundColor: colors.mode === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)', borderColor: colors.border }]}>
                    <Text style={[s.summaryTitle, { color: colors.textMuted }]}>RINGKASAN ASET</Text>
                    <View style={s.summaryRow}><Text style={[s.summaryLabel, { color: colors.textMuted }]}>Total Modal</Text><Text style={[s.summaryVal, { color: colors.textPrimary }]}>{formatRp(manualBuyTotal)}</Text></View>
                    <View style={s.summaryRow}><Text style={[s.summaryLabel, { color: colors.textMuted }]}>Estimasi Saat Ini</Text><Text style={[s.summaryVal, { color: colors.textPrimary }]}>{formatRp(manualEst)}</Text></View>
                    <View style={[s.summaryRow, { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8, marginTop: 4 }]}>
                      <Text style={[s.summaryLabel, { color: colors.textMuted }]}>Selisih</Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[s.summaryVal, { color: manualIsProfit ? '#10B981' : '#EF4444' }]}>{manualIsProfit ? '+' : ''}{formatRp(manualDiff)}</Text>
                        <View style={[s.pctBadge, { backgroundColor: manualIsProfit ? '#10B98115' : '#EF444415' }]}>
                          <Text style={{ fontSize: 10, fontWeight: '800', color: manualIsProfit ? '#10B981' : '#EF4444' }}>{manualIsProfit ? '+' : ''}{manualPct.toFixed(1)}%</Text>
                        </View>
                      </View>
                    </View>
                  </View>
                )}
              </>
            )}

            {/* Submit */}
            <TouchableOpacity style={s.btn} onPress={handleSave} disabled={loading} activeOpacity={0.85}>
              {loading ? <ActivityIndicator color="#FFF" /> : <Text style={s.btnText}>💾 Simpan Aset</Text>}
            </TouchableOpacity>

            <View style={{ height: 40 }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  container: { borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '92%' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingBottom: 16, borderBottomWidth: 1 },
  title: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  subtitle: { fontSize: 11, fontWeight: '600', marginTop: 2, textTransform: 'uppercase', letterSpacing: 1 },
  body: { padding: 20 },

  // Tabs
  tabRow: { flexDirection: 'row', borderRadius: 16, padding: 4, marginBottom: 20, borderWidth: 1 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 13 },
  tabActive: { backgroundColor: ACCENT, shadowColor: ACCENT, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8 },
  tabText: { fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: '#FFF' },

  // Form
  label: { fontSize: 11, fontWeight: '700', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { borderWidth: 1, borderRadius: 16, padding: 14, fontSize: 15, marginBottom: 14, fontWeight: '600' },
  inputLarge: { fontSize: 18, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 10 },

  // Search
  searchWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, marginBottom: 10 },
  searchInput: { flex: 1, paddingVertical: 14, fontSize: 14, fontWeight: '600' },

  // Suggestions
  suggestBox: { borderWidth: 1, borderRadius: 16, overflow: 'hidden', marginBottom: 14 },
  suggestItem: { flexDirection: 'row', alignItems: 'center', padding: 12 },
  suggestIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  exchBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },

  // Info Card
  infoCard: { borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 14 },
  infoIcon: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },

  // Category chips
  catChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, borderWidth: 1 },
  catChipActive: { backgroundColor: ACCENT, borderColor: ACCENT },
  catIcon: { fontSize: 14 },
  catText: { fontSize: 12, fontWeight: '700' },

  // Wallet chips
  chipRow: { marginBottom: 14, flexDirection: 'row' },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, marginRight: 8 },
  chipActive: { backgroundColor: ACCENT },
  chipText: { fontSize: 13, fontWeight: '600' },

  // Summary
  summaryCard: { borderWidth: 1, borderRadius: 16, padding: 16, marginTop: 4, marginBottom: 8 },
  summaryTitle: { fontSize: 10, fontWeight: '800', letterSpacing: 1, marginBottom: 10 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  summaryLabel: { fontSize: 12, fontWeight: '500' },
  summaryVal: { fontSize: 14, fontWeight: '800' },
  summaryFooter: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, paddingTop: 10, marginTop: 6 },
  pctBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },

  // Button
  btn: { padding: 18, borderRadius: 16, alignItems: 'center', marginTop: 10, backgroundColor: ACCENT, shadowColor: ACCENT, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 8 },
  btnText: { color: '#FFF', fontSize: 15, fontWeight: '800', letterSpacing: 0.5 },
});
