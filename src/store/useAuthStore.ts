/**
 * @file useAuthStore.ts
 * @description Sessão do usuário (Supabase Auth, email + senha).
 */

import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';
import { supabase } from '../config/supabase';
import { limparCacheUsuario } from '../services/offline';
import { useEstoqueStore } from './useEstoqueStore';

interface AuthState {
  session: Session | null;
  /** true até a sessão persistida ser lida do storage */
  inicializando: boolean;
  inicializar: () => () => void;
  entrar: (email: string, senha: string) => Promise<void>;
  cadastrar: (email: string, senha: string) => Promise<{ precisaConfirmar: boolean }>;
  recuperarSenha: (email: string) => Promise<void>;
  sair: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  inicializando: true,

  /** Chame uma vez no layout raiz. Retorna a função de cleanup. */
  inicializar: () => {
    supabase.auth.getSession().then(({ data }) => {
      set({ session: data.session, inicializando: false });
    });
    const { data } = supabase.auth.onAuthStateChange((_evento, session) => {
      set({ session, inicializando: false });
      if (!session) useEstoqueStore.getState().resetar();
    });
    return () => data.subscription.unsubscribe();
  },

  entrar: async (email, senha) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
    if (error) throw new Error(traduzir(error.message));
  },

  cadastrar: async (email, senha) => {
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: senha });
    if (error) throw new Error(traduzir(error.message));
    return { precisaConfirmar: !data.session };
  },

  recuperarSenha: async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
    if (error) throw new Error(traduzir(error.message));
  },

  sair: async () => {
    const uid = (await supabase.auth.getUser()).data.user?.id;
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
  if (/rate limit|too many requests/i.test(msg)) {
    return 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.';
  }
  return 'Não foi possível autenticar agora. Verifique seus dados e tente novamente.';
}
