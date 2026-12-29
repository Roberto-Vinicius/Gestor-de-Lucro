/**
 * @file app/login.tsx
 * @description Login / cadastro / recuperação de senha (email + senha).
 */

import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CORES, ESPACAMENTO, RAIO } from '../src/constants';
import { useAuthStore } from '../src/store/useAuthStore';
import { useUIStore } from '../src/store/useUIStore';

type Modo = 'entrar' | 'cadastrar';

export default function LoginScreen() {
  const { entrar, cadastrar, recuperarSenha } = useAuthStore();
  const { mostrarSnackbar } = useUIStore();
  const [modo, setModo] = useState<Modo>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [carregando, setCarregando] = useState(false);

  const emailValido = /^\S+@\S+\.\S+$/.test(email.trim());

  const enviar = async () => {
    if (!emailValido) return mostrarSnackbar('Informe um email válido.', 'aviso');
    if (senha.length < 6) return mostrarSnackbar('A senha deve ter ao menos 6 caracteres.', 'aviso');
    setCarregando(true);
    try {
      if (modo === 'entrar') {
        await entrar(email, senha);
      } else {
        const { precisaConfirmar } = await cadastrar(email, senha);
        if (precisaConfirmar) {
          mostrarSnackbar('Conta criada! Confirme seu email para entrar.', 'sucesso');
          setModo('entrar');
        }
      }
    } catch (e) {
      mostrarSnackbar(e instanceof Error ? e.message : 'Erro inesperado.', 'erro');
    } finally {
      setCarregando(false);
    }
  };

  const esqueci = async () => {
    if (!emailValido) return mostrarSnackbar('Informe seu email para recuperar a senha.', 'aviso');
    try {
      await recuperarSenha(email);
      mostrarSnackbar('Enviamos um email de recuperação.', 'sucesso');
    } catch (e) {
      mostrarSnackbar(e instanceof Error ? e.message : 'Erro inesperado.', 'erro');
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.emoji}>💰</Text>
          <Text style={styles.titulo}>GestorLucro</Text>
          <Text style={styles.subtitulo}>
            {modo === 'entrar' ? 'Entre na sua conta' : 'Crie sua conta'}
          </Text>

          <TextInput
            style={styles.input}
            placeholder="Email"
            placeholderTextColor={CORES.textoSecundario}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            accessibilityLabel="Email"
          />
          <TextInput
            style={styles.input}
            placeholder="Senha"
            placeholderTextColor={CORES.textoSecundario}
            secureTextEntry
            autoCapitalize="none"
            value={senha}
            onChangeText={setSenha}
            onSubmitEditing={enviar}
            accessibilityLabel="Senha"
          />

          <TouchableOpacity style={styles.btn} onPress={enviar} disabled={carregando}>
            {carregando ? (
              <ActivityIndicator color={CORES.texto} />
            ) : (
              <Text style={styles.btnTexto}>{modo === 'entrar' ? 'Entrar' : 'Cadastrar'}</Text>
            )}
          </TouchableOpacity>

          {modo === 'entrar' && (
            <TouchableOpacity onPress={esqueci}>
              <Text style={styles.link}>Esqueci minha senha</Text>
            </TouchableOpacity>
          )}

          <View style={{ height: ESPACAMENTO.md }} />
          <TouchableOpacity onPress={() => setModo(modo === 'entrar' ? 'cadastrar' : 'entrar')}>
            <Text style={styles.link}>
              {modo === 'entrar' ? 'Não tem conta? Cadastre-se' : 'Já tem conta? Entrar'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: CORES.fundo },
  content: { padding: ESPACAMENTO.lg, gap: ESPACAMENTO.md, justifyContent: 'center', flexGrow: 1 },
  emoji: { fontSize: 56, textAlign: 'center' },
  titulo: { color: CORES.texto, fontSize: 28, fontWeight: '800', textAlign: 'center' },
  subtitulo: { color: CORES.textoSecundario, textAlign: 'center', marginBottom: ESPACAMENTO.md },
  input: {
    backgroundColor: CORES.fundoCard,
    borderWidth: 1,
    borderColor: CORES.borda,
    borderRadius: RAIO.md,
    padding: ESPACAMENTO.md,
    color: CORES.texto,
    fontSize: 16,
  },
  btn: {
    backgroundColor: CORES.primaria,
    borderRadius: RAIO.md,
    padding: ESPACAMENTO.md,
    alignItems: 'center',
  },
  btnTexto: { color: CORES.texto, fontSize: 16, fontWeight: '700' },
  link: { color: CORES.primaryLight, textAlign: 'center', fontSize: 14 },
});
