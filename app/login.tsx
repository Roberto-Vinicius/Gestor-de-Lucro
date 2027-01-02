/**
 * @file app/login.tsx
 * @description Autenticação LootLedger sobre fundo PS3 XMB azul:
 * entrar, criar conta (com confirmação de senha), solicitar recuperação de senha e redefinir senha.
 */

import { AppIcon } from '../src/components/AppIcon';
import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import { BrandLogo } from '../src/components/BrandLogo';
import {
  ESPACAMENTO,
  estaInteragindo,
  LARGURA_MAXIMA,
  RAIO,
  REALCE_TOPO_ESCURO,
  SOMBRA_CARD,
  WEB_INPUT_SHELL_PROPS,
} from '../src/constants';
import { useAuthStore } from '../src/store/useAuthStore';
import { extrairOrigemEvento, useTheme } from '../src/store/useThemeStore';
import { useUIStore } from '../src/store/useUIStore';

type Modo = 'entrar' | 'cadastrar' | 'recuperar';

export default function LoginScreen() {
  const {
    entrar,
    cadastrar,
    recuperarSenha,
    atualizarSenha,
    cancelarRecuperacao,
    recuperandoSenha,
  } = useAuthStore();
  const { mostrarSnackbar } = useUIStore();
  const { cores, isDark, alternarTema } = useTheme();
  const reduzirMovimento = useReducedMotion();

  const [modo, setModo] = useState<Modo>('entrar');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [mostrarConfirmarSenha, setMostrarConfirmarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [linkEnviado, setLinkEnviado] = useState(false);

  const emailValido = /^\S+@\S+\.\S+$/.test(email.trim());
  const senhasDiferentes = confirmarSenha.length > 0 && senha !== confirmarSenha;

  const trocarModo = (novoModo: Modo) => {
    setModo(novoModo);
    setConfirmarSenha('');
    setLinkEnviado(false);
  };

  const enviar = async () => {
    if (recuperandoSenha) {
      if (senha.length < 6) {
        return mostrarSnackbar('A nova senha deve ter pelo menos 6 caracteres.', 'aviso');
      }
      if (senha !== confirmarSenha) {
        return mostrarSnackbar('As senhas não conferem. Digite a mesma senha nos dois campos.', 'aviso');
      }
      setCarregando(true);
      try {
        await atualizarSenha(senha);
        setSenha('');
        setConfirmarSenha('');
        mostrarSnackbar('Senha alterada com sucesso.', 'sucesso');
      } catch (e) {
        mostrarSnackbar(
          e instanceof Error ? e.message : 'Não foi possível alterar a senha.',
          'erro'
        );
      } finally {
        setCarregando(false);
      }
      return;
    }

    if (modo === 'recuperar') {
      if (!emailValido) {
        return mostrarSnackbar('Informe um email válido para recuperar a senha.', 'aviso');
      }
      setCarregando(true);
      try {
        await recuperarSenha(email);
        setLinkEnviado(true);
        mostrarSnackbar('Link de recuperação enviado para o seu email.', 'sucesso');
      } catch (e) {
        mostrarSnackbar(
          e instanceof Error ? e.message : 'Não foi possível enviar o email de recuperação.',
          'erro'
        );
      } finally {
        setCarregando(false);
      }
      return;
    }

    if (!emailValido) return mostrarSnackbar('Informe um email válido.', 'aviso');
    if (senha.length < 6) {
      return mostrarSnackbar('A senha deve ter pelo menos 6 caracteres.', 'aviso');
    }
    if (modo === 'cadastrar' && senha !== confirmarSenha) {
      return mostrarSnackbar('As senhas não conferem. Repita a mesma senha.', 'aviso');
    }

    setCarregando(true);
    try {
      if (modo === 'entrar') {
        await entrar(email, senha);
      } else {
        const { precisaConfirmar } = await cadastrar(email, senha);
        if (precisaConfirmar) {
          mostrarSnackbar('Conta criada. Confirme seu email para entrar.', 'sucesso');
          trocarModo('entrar');
        }
      }
    } catch (e) {
      mostrarSnackbar(e instanceof Error ? e.message : 'Não foi possível autenticar.', 'erro');
    } finally {
      setCarregando(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: cores.fundo }]}>
      <View style={styles.topBar}>
        <Pressable
          style={(state) => {
            const { ativo } = estaInteragindo(state);
            return [
              styles.btnTema,
              {
                backgroundColor: ativo ? cores.fundoPressionado : cores.fundoCard,
                borderColor: ativo ? cores.bordaForte : cores.borda,
              },
            ];
          }}
          onPress={(e) => void alternarTema(extrairOrigemEvento(e))}
          accessibilityRole="button"
          accessibilityLabel={isDark ? 'Ativar modo claro' : 'Ativar modo escuro'}
        >
          <AppIcon
            name={isDark ? 'sunny-outline' : 'moon-outline'}
            size={18}
            color={cores.textoSecundario}
          />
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
                : FadeInDown.duration(220).easing(Easing.bezier(0.22, 1, 0.36, 1))
            }
            style={styles.cardWrapper}
          >
            {/* Assinatura plana centralizada */}
            <View style={styles.brand}>
              <BrandLogo tamanho="lg" />
              <Text style={[styles.brandSub, { color: cores.textoTerciario }]}>
                Estoque, lotes e lucro real em um só lugar
              </Text>
            </View>

            {/* Painel sólido com hairline */}
            <View
              style={[
                styles.card,
                !isDark && SOMBRA_CARD,
                { backgroundColor: cores.fundoCard, borderColor: cores.borda },
              ]}
            >
              {recuperandoSenha ? (
                /* ─── Fluxo 1: Definir nova senha (após clicar no link do email) ─── */
                <>
                  <View style={styles.cabecalhoFluxo}>
                    <Text style={[styles.tituloFluxo, { color: cores.texto }]}>
                      Definir nova senha
                    </Text>
                    <Text style={[styles.descFluxo, { color: cores.textoSecundario }]}>
                      Escolha uma nova senha para voltar a acessar sua conta.
                    </Text>
                  </View>

                  <View style={styles.campo}>
                    <Text style={[styles.label, { color: cores.texto }]}>Nova senha</Text>
                    <View
                      {...WEB_INPUT_SHELL_PROPS}
                      style={[
                        styles.inputBox,
                        { backgroundColor: cores.fundoInput, borderColor: cores.bordaForte },
                      ]}
                    >
                      <AppIcon name="lock-closed-outline" size={18} color={cores.textoTerciario} />
                      <TextInput
                        style={[styles.input, { color: cores.texto }]}
                        placeholder="Mínimo 6 caracteres"
                        placeholderTextColor={cores.textoTerciario}
                        secureTextEntry={!mostrarSenha}
                        autoCapitalize="none"
                        autoComplete="new-password"
                        value={senha}
                        onChangeText={setSenha}
                        accessibilityLabel="Nova senha"
                      />
                      <Pressable
                        onPress={() => setMostrarSenha((v) => !v)}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                      >
                        <AppIcon
                          name={mostrarSenha ? 'eye-off-outline' : 'eye-outline'}
                          size={19}
                          color={cores.textoSecundario}
                        />
                      </Pressable>
                    </View>
                  </View>

                  <View style={styles.campo}>
                    <Text style={[styles.label, { color: cores.texto }]}>Repetir nova senha</Text>
                    <View
                      {...WEB_INPUT_SHELL_PROPS}
                      style={[
                        styles.inputBox,
                        {
                          backgroundColor: cores.fundoInput,
                          borderColor: senhasDiferentes ? cores.erro : cores.bordaForte,
                        },
                      ]}
                    >
                      <AppIcon
                        name="shield-checkmark-outline"
                        size={18}
                        color={senhasDiferentes ? cores.erro : cores.textoTerciario}
                      />
                      <TextInput
                        style={[styles.input, { color: cores.texto }]}
                        placeholder="Digite a nova senha novamente"
                        placeholderTextColor={cores.textoTerciario}
                        secureTextEntry={!mostrarConfirmarSenha}
                        autoCapitalize="none"
                        autoComplete="new-password"
                        value={confirmarSenha}
                        onChangeText={setConfirmarSenha}
                        onSubmitEditing={() => void enviar()}
                        accessibilityLabel="Repetir nova senha"
                      />
                      <Pressable
                        onPress={() => setMostrarConfirmarSenha((v) => !v)}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={
                          mostrarConfirmarSenha ? 'Ocultar confirmação' : 'Mostrar confirmação'
                        }
                      >
                        <AppIcon
                          name={mostrarConfirmarSenha ? 'eye-off-outline' : 'eye-outline'}
                          size={19}
                          color={cores.textoSecundario}
                        />
                      </Pressable>
                    </View>
                    {senhasDiferentes && (
                      <Text style={[styles.erroInline, { color: cores.erro }]}>
                        As senhas não conferem.
                      </Text>
                    )}
                  </View>

                  <Pressable
                    style={(state) => {
                      const { ativo } = estaInteragindo(state);
                      return [
                        styles.btn,
                        {
                          backgroundColor: ativo ? cores.acaoPrimariaHover : cores.acaoPrimaria,
                          opacity: carregando ? 0.7 : 1,
                        },
                      ];
                    }}
                    onPress={() => void enviar()}
                    disabled={carregando}
                    accessibilityRole="button"
                  >
                    {carregando ? (
                      <ActivityIndicator color={cores.textoSobreAcaoPrimaria} />
                    ) : (
                      <Text style={[styles.btnTexto, { color: cores.textoSobreAcaoPrimaria }]}>
                        Salvar nova senha
                      </Text>
                    )}
                  </Pressable>

                  <Pressable
                    style={styles.btnLinkCentro}
                    onPress={() => {
                      setSenha('');
                      setConfirmarSenha('');
                      void cancelarRecuperacao();
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.linkInline, { color: cores.textoSecundario }]}>
                      Cancelar e voltar ao login
                    </Text>
                  </Pressable>
                </>
              ) : modo === 'recuperar' ? (
                /* ─── Fluxo 2: Solicitar recuperação de senha ─── */
                <>
                  <View style={styles.cabecalhoFluxo}>
                    <Text style={[styles.tituloFluxo, { color: cores.texto }]}>
                      Recuperar senha
                    </Text>
                    <Text style={[styles.descFluxo, { color: cores.textoSecundario }]}>
                      Informe o email cadastrado para receber o link de redefinição.
                    </Text>
                  </View>

                  {linkEnviado ? (
                    <View
                      style={[
                        styles.avisoEnviado,
                        {
                          backgroundColor: cores.primariaSuave,
                          borderColor: cores.primariaBorda,
                        },
                      ]}
                    >
                      <AppIcon name="mail-open-outline" size={22} color={cores.primaria} />
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text style={[styles.avisoTitulo, { color: cores.primariaTexto }]}>
                          Verifique seu email
                        </Text>
                        <Text style={[styles.avisoDesc, { color: cores.textoSecundario }]}>
                          Se existir uma conta com {email.trim()}, enviamos o link para criar uma
                          nova senha. Confira também a caixa de spam.
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  <View style={styles.campo}>
                    <Text style={[styles.label, { color: cores.texto }]}>Email da conta</Text>
                    <View
                      {...WEB_INPUT_SHELL_PROPS}
                      style={[
                        styles.inputBox,
                        { backgroundColor: cores.fundoInput, borderColor: cores.bordaForte },
                      ]}
                    >
                      <AppIcon name="mail-outline" size={18} color={cores.textoTerciario} />
                      <TextInput
                        style={[styles.input, { color: cores.texto }]}
                        placeholder="voce@exemplo.com"
                        placeholderTextColor={cores.textoTerciario}
                        autoCapitalize="none"
                        autoComplete="email"
                        keyboardType="email-address"
                        value={email}
                        onChangeText={setEmail}
                        onSubmitEditing={() => void enviar()}
                        accessibilityLabel="Email para recuperação"
                      />
                    </View>
                  </View>

                  <Pressable
                    style={(state) => {
                      const { ativo } = estaInteragindo(state);
                      return [
                        styles.btn,
                        {
                          backgroundColor: ativo ? cores.acaoPrimariaHover : cores.acaoPrimaria,
                          opacity: carregando ? 0.7 : 1,
                        },
                      ];
                    }}
                    onPress={() => void enviar()}
                    disabled={carregando}
                    accessibilityRole="button"
                  >
                    {carregando ? (
                      <ActivityIndicator color={cores.textoSobreAcaoPrimaria} />
                    ) : (
                      <Text style={[styles.btnTexto, { color: cores.textoSobreAcaoPrimaria }]}>
                        {linkEnviado ? 'Reenviar link' : 'Enviar link de recuperação'}
                      </Text>
                    )}
                  </Pressable>

                  <Pressable
                    style={styles.btnLinkCentro}
                    onPress={() => trocarModo('entrar')}
                    accessibilityRole="button"
                  >
                    <AppIcon name="arrow-back" size={15} color={cores.primaria} />
                    <Text style={[styles.linkInline, { color: cores.primaria }]}>
                      Voltar para entrar
                    </Text>
                  </Pressable>
                </>
              ) : (
                /* ─── Fluxo 3: Entrar ou Criar conta ─── */
                <>
                  <View
                    style={[
                      styles.segmented,
                      { backgroundColor: cores.fundoSutil, borderColor: cores.borda },
                    ]}
                  >
                    <Pressable
                      style={(state) => {
                        const { hovered } = estaInteragindo(state);
                        return [
                          styles.segmentBtn,
                          modo === 'entrar'
                            ? [
                                { backgroundColor: cores.fundoCard, borderColor: cores.borda, borderWidth: 1 },
                                isDark && REALCE_TOPO_ESCURO,
                              ]
                            : hovered
                              ? { backgroundColor: cores.fundoPressionado }
                              : undefined,
                        ];
                      }}
                      onPress={() => trocarModo('entrar')}
                      accessibilityRole="button"
                      accessibilityState={{ selected: modo === 'entrar' }}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color:
                              modo === 'entrar' ? cores.texto : cores.textoSecundario,
                            fontWeight: modo === 'entrar' ? '500' : '400',
                          },
                        ]}
                      >
                        Entrar
                      </Text>
                    </Pressable>
                    <Pressable
                      style={(state) => {
                        const { hovered } = estaInteragindo(state);
                        return [
                          styles.segmentBtn,
                          modo === 'cadastrar'
                            ? [
                                { backgroundColor: cores.fundoCard, borderColor: cores.borda, borderWidth: 1 },
                                isDark && REALCE_TOPO_ESCURO,
                              ]
                            : hovered
                              ? { backgroundColor: cores.fundoPressionado }
                              : undefined,
                        ];
                      }}
                      onPress={() => trocarModo('cadastrar')}
                      accessibilityRole="button"
                      accessibilityState={{ selected: modo === 'cadastrar' }}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color:
                              modo === 'cadastrar' ? cores.texto : cores.textoSecundario,
                            fontWeight: modo === 'cadastrar' ? '500' : '400',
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
                      {...WEB_INPUT_SHELL_PROPS}
                      style={[
                        styles.inputBox,
                        { backgroundColor: cores.fundoInput, borderColor: cores.bordaForte },
                      ]}
                    >
                      <AppIcon name="mail-outline" size={18} color={cores.textoTerciario} />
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
                        <Pressable
                          onPress={() => trocarModo('recuperar')}
                          hitSlop={8}
                          accessibilityRole="button"
                        >
                          <Text style={[styles.linkInline, { color: cores.primaria }]}>
                            Recuperar senha
                          </Text>
                        </Pressable>
                      )}
                    </View>
                    <View
                      {...WEB_INPUT_SHELL_PROPS}
                      style={[
                        styles.inputBox,
                        { backgroundColor: cores.fundoInput, borderColor: cores.bordaForte },
                      ]}
                    >
                      <AppIcon name="lock-closed-outline" size={18} color={cores.textoTerciario} />
                      <TextInput
                        style={[styles.input, { color: cores.texto }]}
                        placeholder="Mínimo 6 caracteres"
                        placeholderTextColor={cores.textoTerciario}
                        secureTextEntry={!mostrarSenha}
                        autoCapitalize="none"
                        autoComplete={modo === 'cadastrar' ? 'new-password' : 'password'}
                        value={senha}
                        onChangeText={setSenha}
                        onSubmitEditing={modo === 'entrar' ? () => void enviar() : undefined}
                        accessibilityLabel="Senha"
                      />
                      <Pressable
                        onPress={() => setMostrarSenha((v) => !v)}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                      >
                        <AppIcon
                          name={mostrarSenha ? 'eye-off-outline' : 'eye-outline'}
                          size={19}
                          color={cores.textoSecundario}
                        />
                      </Pressable>
                    </View>
                  </View>

                  {modo === 'cadastrar' && (
                    <View style={styles.campo}>
                      <Text style={[styles.label, { color: cores.texto }]}>Repetir senha</Text>
                      <View
                        {...WEB_INPUT_SHELL_PROPS}
                        style={[
                          styles.inputBox,
                          {
                            backgroundColor: cores.fundoInput,
                            borderColor: senhasDiferentes ? cores.erro : cores.bordaForte,
                          },
                        ]}
                      >
                        <AppIcon
                          name="shield-checkmark-outline"
                          size={18}
                          color={senhasDiferentes ? cores.erro : cores.textoTerciario}
                        />
                        <TextInput
                          style={[styles.input, { color: cores.texto }]}
                          placeholder="Digite a senha novamente"
                          placeholderTextColor={cores.textoTerciario}
                          secureTextEntry={!mostrarConfirmarSenha}
                          autoCapitalize="none"
                          autoComplete="new-password"
                          value={confirmarSenha}
                          onChangeText={setConfirmarSenha}
                          onSubmitEditing={() => void enviar()}
                          accessibilityLabel="Repetir senha"
                        />
                        <Pressable
                          onPress={() => setMostrarConfirmarSenha((v) => !v)}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel={
                            mostrarConfirmarSenha
                              ? 'Ocultar confirmação de senha'
                              : 'Mostrar confirmação de senha'
                          }
                        >
                          <AppIcon
                            name={mostrarConfirmarSenha ? 'eye-off-outline' : 'eye-outline'}
                            size={19}
                            color={cores.textoSecundario}
                          />
                        </Pressable>
                      </View>
                      {senhasDiferentes && (
                        <Text style={[styles.erroInline, { color: cores.erro }]}>
                          As senhas não conferem.
                        </Text>
                      )}
                    </View>
                  )}

                  <Pressable
                    style={(state) => {
                      const { ativo } = estaInteragindo(state);
                      return [
                        styles.btn,
                        {
                          backgroundColor: ativo ? cores.acaoPrimariaHover : cores.acaoPrimaria,
                          opacity: carregando ? 0.7 : 1,
                        },
                      ];
                    }}
                    onPress={() => void enviar()}
                    disabled={carregando}
                    accessibilityRole="button"
                  >
                    {carregando ? (
                      <ActivityIndicator color={cores.textoSobreAcaoPrimaria} />
                    ) : (
                      <Text style={[styles.btnTexto, { color: cores.textoSobreAcaoPrimaria }]}>
                        {modo === 'entrar' ? 'Entrar na conta' : 'Criar conta'}
                      </Text>
                    )}
                  </Pressable>
                </>
              )}
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, position: 'relative', overflow: 'hidden' },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: ESPACAMENTO.md,
    paddingTop: ESPACAMENTO.sm,
    zIndex: 2,
  },
  btnTema: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RAIO.md,
    borderWidth: 1,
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
    justifyContent: 'center',
    gap: 8,
  },
  brandSub: {
    fontSize: 13,
    fontWeight: '400',
    textAlign: 'center',
  },
  card: {
    borderRadius: RAIO.xl,
    borderWidth: 1,
    padding: ESPACAMENTO.lg,
    gap: ESPACAMENTO.md,
  },
  cabecalhoFluxo: {
    gap: 4,
  },
  tituloFluxo: {
    fontSize: 18,
    fontWeight: '500',
  },
  descFluxo: {
    fontSize: 13,
    lineHeight: 20,
  },
  avisoEnviado: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 12,
    borderRadius: RAIO.md,
    borderWidth: 1,
  },
  avisoTitulo: {
    fontSize: 13,
    fontWeight: '500',
  },
  avisoDesc: {
    fontSize: 12,
    lineHeight: 18,
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: RAIO.md,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 36,
    borderRadius: RAIO.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '500',
  },
  campo: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    fontSize: 13,
    fontWeight: '500',
  },
  linkInline: {
    fontSize: 13,
    fontWeight: '500',
  },
  btnLinkCentro: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 36,
  },
  erroInline: {
    fontSize: 12,
    fontWeight: '400',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: RAIO.md,
    paddingHorizontal: 12,
    minHeight: 44,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
  },
  btn: {
    borderRadius: RAIO.md,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  btnTexto: {
    fontSize: 14,
    fontWeight: '500',
  },
});
