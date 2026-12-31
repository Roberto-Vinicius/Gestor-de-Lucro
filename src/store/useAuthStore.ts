/**
 * @file useAuthStore.ts
 * @description Sessão do usuário (Supabase Auth: email + senha, cadastro e recuperação de senha).
 */

import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { supabase } from '../config/supabase';
import { limparCacheUsuario } from '../services/offline';
import { useEstoqueStore } from './useEstoqueStore';

interface AuthState {
  session: Session | null;
  /** true até a sessão persistida ser lida do storage */
  inicializando: boolean;
  /** true quando o usuário abre o link de redefinição de senha do Supabase */
  recuperandoSenha: boolean;
  inicializar: () => () => void;
  entrar: (email: string, senha: string) => Promise<void>;
  cadastrar: (email: string, senha: string) => Promise<{ precisaConfirmar: boolean }>;
  recuperarSenha: (email: string) => Promise<void>;
  atualizarSenha: (novaSenha: string) => Promise<void>;
  cancelarRecuperacao: () => Promise<void>;
  sair: () => Promise<void>;
}

function obterUrlRedirecionamentoLogin(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/login`;
  }
  return Linking.createURL('login');
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  inicializando: true,
  recuperandoSenha: false,

  /** Chame uma vez no layout raiz. Retorna a função de cleanup. */
  inicializar: () => {
    supabase.auth.getSession().then(({ data }) => {
      set({ session: data.session, inicializando: false });
    });
    const { data } = supabase.auth.onAuthStateChange((evento, session) => {
      if (evento === 'PASSWORD_RECOVERY') {
        set({ session, inicializando: false, recuperandoSenha: true });
        return;
      }
      set((prev) => ({
        session,
        inicializando: false,
        recuperandoSenha: session ? prev.recuperandoSenha : false,
      }));
      if (!session) useEstoqueStore.getState().resetar();
    });
    return () => data.subscription.unsubscribe();
  },

  entrar: async (email, senha) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: senha,
    });
    if (error) throw new Error(traduzir(error.message));
  },

  cadastrar: async (email, senha) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: senha,
      options: { emailRedirectTo: obterUrlRedirecionamentoLogin() },
    });
    if (error) throw new Error(traduzir(error.message));
    return { precisaConfirmar: !data.session };
  },

  recuperarSenha: async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: obterUrlRedirecionamentoLogin(),
    });
    if (error) throw new Error(traduzir(error.message));
  },

  atualizarSenha: async (novaSenha) => {
    const { error } = await supabase.auth.updateUser({ password: novaSenha });
    if (error) throw new Error(traduzir(error.message));
    set({ recuperandoSenha: false });
  },

  cancelarRecuperacao: async () => {
    set({ recuperandoSenha: false });
    await supabase.auth.signOut();
    useEstoqueStore.getState().resetar();
  },

  sair: async () => {
    const uid = (await supabase.auth.getUser()).data.user?.id;
    set({ recuperandoSenha: false });
    await supabase.auth.signOut();
    if (uid) {
      await limparCacheUsuario(uid);
    }
    useEstoqueStore.getState().resetar();
  },
}));

function traduzir(msg: string): string {
  if (/invalid login credentials/i.test(msg)) return 'Email ou senha incorretos.';
  if (/already registered/i.test(msg)) return 'Não foi possível concluir o cadastro com este email.';
  if (/email not confirmed/i.test(msg)) return 'Confirme seu email antes de entrar.';
  if (/password should be at least/i.test(msg)) return 'A senha deve ter pelo menos 6 caracteres.';
  if (/same password|different from the old password/i.test(msg)) {
    return 'A nova senha precisa ser diferente da senha atual.';
  }
  if (/rate limit|too many requests/i.test(msg)) {
    return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
  }
  return 'Não foi possível autenticar agora. Verifique seus dados e tente novamente.';
}
