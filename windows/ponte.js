/* Faz o jogo enxergar o Windows do mesmo jeito que enxerga o aplicativo do celular */
self.Capacitor = { isNativePlatform: () => true, Plugins: { IVConta: {
  id: async () => ({}),
  login: async o => { const r = await self.IVWIN.login(o); if (r.err) throw Object.assign(Error(r.msg || ''), { code: r.err }); return r; },
  logout: async () => {}
} } };
