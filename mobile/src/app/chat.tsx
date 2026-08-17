// @ts-nocheck
import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator, Keyboard, TouchableWithoutFeedback } from 'react-native';
import { Send, Bot, User, Sparkles, ChevronLeft } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import api from '../api';
import { useAppTheme } from '../contexts/theme-context';
import ThemeToggle from '../components/theme-toggle';

export default function ChatScreen() {
  const { colors } = useAppTheme();
  const router = useRouter();
  const [messages, setMessages] = useState([
    { id: '1', role: 'ai', content: 'Halo Andi! Saya asisten keuangan AI kamu. Mau tanya soal pengeluaran, aset, atau strategi menabung bulan ini?' }
  ]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);
  const flatListRef = useRef(null);

  useEffect(() => {
    const showSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardVisible(false));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  const sendMessage = async () => {
    if (!inputText.trim() || isLoading) return;

    const userMsg = { id: Date.now().toString(), role: 'user', content: inputText };
    setMessages(prev => [...prev, userMsg]);
    const prompt = inputText;
    setInputText('');
    setIsLoading(true);

    try {
      const res = await api.post('/api/ai/chat', { prompt });
      const aiMsg = { id: (Date.now() + 1).toString(), role: 'ai', content: res.data.response || res.data.message || 'Maaf, saya tidak mendapatkan jawaban.' };
      setMessages(prev => [...prev, aiMsg]);
    } catch (err) {
      setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'ai', content: '❌ Gagal menghubungi server. Pastikan koneksi jaringan Anda stabil.' }]);
    }

    setIsLoading(false);
  };

  const renderItem = ({ item }) => {
    const isUser = item.role === 'user';
    return (
      <View style={[styles.msgRow, isUser ? styles.msgRowUser : styles.msgRowAI]}>
        {!isUser && (
          <LinearGradient colors={colors.aiGradient} style={styles.avatar}>
            <Bot color="#FFF" size={14} />
          </LinearGradient>
        )}
        <View style={[styles.bubble, isUser ? { backgroundColor: colors.accentBlue, borderBottomRightRadius: 4 } : [styles.bubbleAI, { backgroundColor: colors.surface, borderColor: colors.border }]]}>
          <Text style={[styles.bubbleText, { color: isUser ? '#FFF' : colors.textPrimary }]}>{item.content}</Text>
        </View>
        {isUser && (
          <View style={[styles.avatarUser, { backgroundColor: colors.surfaceAlt }]}>
            <User color={colors.textSecondary} size={14} />
          </View>
        )}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView style={[styles.container, { backgroundColor: colors.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <View style={styles.container}>

      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.surfaceAlt }]}>
            <ChevronLeft color={colors.textPrimary} size={20} />
          </TouchableOpacity>
          <LinearGradient colors={colors.aiGradient} style={styles.headerIcon}>
            <Sparkles color="#FFF" size={16} />
          </LinearGradient>
          <View>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>AI Assistant</Text>
            <View style={styles.onlineRow}>
              <View style={styles.onlineDot} />
              <Text style={[styles.onlineText, { color: colors.textMuted }]}>Online</Text>
            </View>
          </View>
        </View>
        <ThemeToggle />
      </View>

      {/* Messages */}
      {messages.length <= 1 ? (
        <View style={styles.heroWrap}>
          <LinearGradient colors={colors.aiGradient} style={styles.heroIcon}>
            <Sparkles color="#FFF" size={30} />
          </LinearGradient>
          <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>Halo, Andi!</Text>
          <Text style={[styles.heroSubtitle, { color: colors.textMuted }]}>{messages[0]?.content}</Text>
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.chatList}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        />
      )}

      {/* Suggestions */}
      {messages.length <= 2 && (
        <View style={styles.suggestRow}>
          {['Ringkasan keuangan saya', 'Analisis pengeluaran', 'Saran investasi'].map((s, i) => (
            <TouchableOpacity key={i} onPress={() => { setInputText(s); }} style={[styles.suggestChip, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.suggestText, { color: colors.accentBlue }]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
        </View>
      </TouchableWithoutFeedback>

      {/* Input */}
      <View style={[styles.inputOuter, { backgroundColor: colors.bg, paddingBottom: isKeyboardVisible ? 10 : 30 }]}>
        <View style={[styles.inputWrapper, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <TextInput
            style={[styles.input, { color: colors.textPrimary }]}
            placeholder="Tanya soal keuanganmu..."
            placeholderTextColor={colors.textMuted}
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={500}
            returnKeyType="send"
            onSubmitEditing={sendMessage}
            blurOnSubmit={false}
          />
          <TouchableOpacity onPress={sendMessage} disabled={isLoading || !inputText.trim()}>
            <View style={[styles.sendBtn, { backgroundColor: inputText.trim() ? colors.accentBlue : colors.surfaceAlt }]}>
              {isLoading ? <ActivityIndicator color="#FFF" size="small" /> : <Send color={inputText.trim() ? '#FFF' : colors.textMuted} size={16} />}
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 58, paddingBottom: 14, borderBottomWidth: 1 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  backBtn: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  headerIcon: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  onlineRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  onlineDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#4ADE80' },
  onlineText: { fontSize: 11, fontWeight: '500' },

  chatList: { padding: 16, paddingBottom: 8 },

  heroWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },
  heroIcon: { width: 64, height: 64, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginBottom: 18 },
  heroTitle: { fontSize: 22, fontWeight: '800', marginBottom: 10 },
  heroSubtitle: { fontSize: 14, lineHeight: 21, textAlign: 'center' },

  msgRow: { flexDirection: 'row', marginBottom: 16, alignItems: 'flex-end' },
  msgRowUser: { justifyContent: 'flex-end' },
  msgRowAI: { justifyContent: 'flex-start' },
  avatar: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 8 },
  avatarUser: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginLeft: 8 },

  bubble: { maxWidth: '75%', padding: 14, borderRadius: 18 },
  bubbleAI: { borderBottomLeftRadius: 4, borderWidth: 1 },
  bubbleText: { fontSize: 14, lineHeight: 21 },

  suggestRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  suggestChip: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  suggestText: { fontSize: 12, fontWeight: '600' },

  inputOuter: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: Platform.OS === 'ios' ? 100 : 90 },
  inputWrapper: { flexDirection: 'row', borderRadius: 22, padding: 5, paddingLeft: 18, alignItems: 'flex-end', borderWidth: 1 },
  input: { flex: 1, fontSize: 14, maxHeight: 80, paddingTop: 10, paddingBottom: 10 },
  sendBtn: { width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center', marginLeft: 8 },
});
