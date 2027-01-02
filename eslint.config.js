const expoConfig = require('eslint-config-expo/flat');

module.exports = [
  ...expoConfig,
  { ignores: ['node_modules', 'dist', '.expo', '.agents', 'supabase/functions'] },
  {
    // Regras novas do React Compiler: falsos positivos com Animated.Value em useRef
    rules: {
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'warn',
    },
  },
];
