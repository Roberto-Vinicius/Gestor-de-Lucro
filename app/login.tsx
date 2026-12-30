/**
 * @file app/login.tsx
 * @description Autenticação minimalista estilo suíço (superfícies sólidas, contraste WCAG AA+, Pressable).
 */

import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { Easing, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ESPACAMENTO, LARGURA_MAXIMA, RAIO } from '../src/constants';
import { useAuthStore } from '../src/store/useAuthStore';
import { extrairOrigemEvento, useTheme } from '../src/store/useThemeStore';
import { useUIStore } from '../src/store/useUIStore';

type Modo = 'entrar' | 'cadastrar';

const LOGO_ROLO = require('../assets/logo-rolo.png');

export default function LoginScreen() {
  const { entrar, cadastrar, recuperarSenha } = useAuthStore();
  const { mostrarSnackbar } = useUIStore();
  const { cores, isDark, alternarTema } = useTheme();
  const reduzirMovimento = useReducedMotion();

  const [modo, setModo] = useState<Modo>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);

  const emailValido = /^\S+@\S+\.\S+$/.test(email.trim());

  const enviar = async () => {
    if (!emailValido) return mostrarSnackbar('Informe um email válido.', 'aviso');
    if (senha.length < 6) {
      return mostrarSnackbar('A senha deve ter pelo menos 6 caracteres.', 'aviso');
    }
    setCarregando(true);
    try {
      if (modo === 'entrar') {
        await entrar(email, senha);
      } else {
        const { precisaConfirmar } = await cadastrar(email, senha);
        if (precisaConfirmar) {
          mostrarSnackbar('Conta criada. Confirme seu email para entrar.', 'sucesso');
          setModo('entrar');
        }
      }
    } catch (e) {
      mostrarSnackbar(e instanceof Error ? e.message : 'Não foi possível autenticar.', 'erro');
    } finally {
      setCarregando(false);
    }
  };

  const esqueci = async () => {
    if (!emailValido) {
      return mostrarSnackbar('Digite seu email acima para recuperar a senha.', 'aviso');
    }
    try {
      await recuperarSenha(email);
      mostrarSnackbar('Enviamos o link de recuperação para seu email.', 'sucesso');
    } catch (e) {
      mostrarSnackbar(e instanceof Error ? e.message : 'Não foi possível enviar o email.', 'erro');
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]}>
      <View style={styles.topBar}>
        <Pressable
          style={({ pressed }) => [
            styles.btnTema,
            {
              backgroundColor: pressed ? cores.fundoSutil : cores.fundoCard,
              borderColor: cores.borda,
            },
          ]}
          onPress={(e) => void alternarTema(extrairOrigemEvento(e))}
          accessibilityRole="button"
          accessibilityLabel={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
        >
          <Ionicons
            name={isDark ? 'sunny-outline' : 'moon-outline'}
            size={17}
            color={cores.primaria}
          />
          <Text style={[styles.btnTemaTexto, { color: cores.texto }]}>
            {isDark ? 'Claro' : 'Escuro'}
          </Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View
            entering={
              reduzirMovimento
                ? undefined
                : FadeInDown.duration(260).easing(Easing.out(Easing.cubic))
            }
            style={styles.cardWrapper}
          >
            {/* Marca */}
            <View style={styles.brand}>
              <View style={[styles.logoBox, { backgroundColor: cores.primaria }]}>
                <Image
                  source={LOGO_ROLO}
                  style={styles.logoImg}
                  resizeMode="contain"
                  accessibilityIgnoresInvertColors
                />
              </View>
              <Text style={[styles.titulo, { color: cores.texto }]}>Lucrando</Text>
              <Text style={[styles.subtitulo, { color: cores.textoSecundario }]}>
                Estoque, vendas e margem líquida sem planilhas.
              </Text>
            </View>

            {/* Formulário sólido */}
            <View
              style={[
                styles.card,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              <View
                style={[
                  styles.segmented,
                  { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                ]}
              >
                <Pressable
                  style={[
                    styles.segmentBtn,
                    modo === 'entrar' && { backgroundColor: cores.primaria },
                  ]}
                  onPress={() => setModo('entrar')}
                  accessibilityRole="button"
                  accessibilityState={{ selected: modo === 'entrar' }}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color:
                          modo === 'entrar'
                            ? cores.textoSobrePrimaria
                            : cores.textoSecundario,
                      },
                    ]}
                  >
                    Entrar
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.segmentBtn,
                    modo === 'cadastrar' && { backgroundColor: cores.primaria },
                  ]}
                  onPress={() => setModo('cadastrar')}
                  accessibilityRole="button"
                  accessibilityState={{ selected: modo === 'cadastrar' }}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      {
                        color:
                          modo === 'cadastrar'
                            ? cores.textoSobrePrimaria
                            : cores.textoSecundario,
                      },
                    ]}
                  >
                    Criar conta
                  </Text>
                </Pressable>
              </View>

              <View style={styles.campo}>
                <Text style={[styles.label, { color: cores.texto }]}>Email</Text>
                <View
                  style={[
                    styles.inputBox,
                    { backgroundColor: cores.fundoInput, borderColor: cores.bordaForte },
                  ]}
                >
                  <Ionicons name="mail-outline" size={18} color={cores.textoTerciario} />
                  <TextInput
                    style={[styles.input, { color: cores.texto }]}
                    placeholder="voce@exemplo.com"
                    placeholderTextColor={cores.textoTerciario}
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    value={email}
                    onChangeText={setEmail}
                    accessibilityLabel="Email"
                  />
                </View>
              </View>

              <View style={styles.campo}>
                <View style={styles.labelRow}>
                  <Text style={[styles.label, { color: cores.texto }]}>Senha</Text>
                  {modo === 'entrar' && (
                    <Pressable onPress={esqueci} hitSlop={8} accessibilityRole="button">
                      <Text style={[styles.linkInline, { color: cores.primaria }]}>
                        Esqueci a senha
                      </Text>
                    </Pressable>
                  )}
                </View>
                <View
                  style={[
                    styles.inputBox,
                    { backgroundColor: cores.fundoInput, borderColor: cores.bordaForte },
                  ]}
                >
                  <Ionicons name="lock-closed-outline" size={18} color={cores.textoTerciario} />
                  <TextInput
                    style={[styles.input, { color: cores.texto }]}
                    placeholder="Mínimo 6 caracteres"
                    placeholderTextColor={cores.textoTerciario}
                    secureTextEntry={!mostrarSenha}
                    autoCapitalize="none"
                    autoComplete="password"
                    value={senha}
                    onChangeText={setSenha}
                    onSubmitEditing={enviar}
                    accessibilityLabel="Senha"
                  />
                  <Pressable
                    onPress={() => setMostrarSenha((v) => !v)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    <Ionicons
                      name={mostrarSenha ? 'eye-off-outline' : 'eye-outline'}
                      size={19}
                      color={cores.textoSecundario}
                    />
                  </Pressable>
                </View>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.btn,
                  {
                    backgroundColor: pressed ? cores.primariaEscura : cores.primaria,
                    opacity: carregando ? 0.7 : 1,
                  },
                ]}
                onPress={enviar}
                disabled={carregando}
                accessibilityRole="button"
              >
                {carregando ? (
                  <ActivityIndicator color={cores.textoSobrePrimaria} />
                ) : (
                  <Text style={[styles.btnTexto, { color: cores.textoSobrePrimaria }]}>
                    {modo === 'entrar' ? 'Entrar na conta' : 'Criar conta'}
                  </Text>
                )}
              </Pressable>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: ESPACAMENTO.md,
    paddingTop: ESPACAMENTO.sm,
  },
  btnTema: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  btnTemaTexto: {
    fontSize: 13,
    fontWeight: '600',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: ESPACAMENTO.lg,
  },
  cardWrapper: {
    width: '100%',
    maxWidth: LARGURA_MAXIMA.login,
    alignSelf: 'center',
    gap: ESPACAMENTO.lg,
  },
  brand: {
    alignItems: 'center',
    gap: 8,
  },
  logoBox: {
    width: 48,
    height: 48,
    borderRadius: RAIO.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  logoImg: {
    width: 30,
    height: 30,
  },
  titulo: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  subtitulo: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 290,
  },
  card: {
    borderRadius: RAIO.lg,
    borderWidth: 1,
    padding: ESPACAMENTO.lg,
    gap: ESPACAMENTO.md,
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 3,
    gap: 3,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: RAIO.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
  },
  campo: {
    gap: 6,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  linkInline: {
    fontSize: 13,
    fontWeight: '600',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 14,
    minHeight: 48,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 12,
  },
  btn: {
    borderRadius: RAIO.md,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  btnTexto: {
    fontSize: 15,
    fontWeight: '700',
  },
});
