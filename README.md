# Império do Vidro

- `game/index.html`: o jogo. É o único arquivo que se edita para mudar o jogo.
- `npm run release`: gera uma versão nova em `update/`. Depois de enviada ao GitHub, os celulares baixam sozinhos ao abrir o jogo.
- `android/`: o aplicativo. Só precisa de APK novo quando algo aqui muda (ícone, anúncios, permissões). O GitHub gera o APK e coloca em Releases.
- `android/teste.keystore`: chave só da versão de teste. A chave da Play Store não pode ficar neste repositório.
- `windows/`: o aplicativo do Windows (mesmo jogo, mesma conta). O GitHub gera o instalador e coloca na release `windows`. Só precisa de instalador novo quando algo nesta pasta muda.
