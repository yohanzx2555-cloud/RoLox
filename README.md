# RoLox

RoLox é uma experiência 3D social, pensada primeiro para celular. A Baseplace é um espaço público compartilhado: visitantes entram automaticamente, recebem uma identidade temporária e podem andar pelo mesmo mundo e conversar no chat em tempo real.

## Recursos atuais

- Mundo 3D em terceira pessoa com personagem visível.
- Movimento com WASD no computador e joystick virtual no celular; botão de pulo e câmera girada por arraste.
- Texturas pixeladas nos materiais do cenário — os blocos são apenas visuais, não há mineração nem construção como mecânica.
- Entrada automática como visitante, sem cadastro obrigatório.
- Uma Baseplace pública compartilhada com presença, posições e chat em tempo real usando Firebase Realtime Database.
- Layout imersivo, sem painéis laterais e sem menus desnecessários.

## Publicação e Firebase

O frontend usa a configuração web do projeto Firebase `rolox-8e385`. Ela é pública por natureza; a segurança depende das regras do Firebase. Nunca coloque credenciais privadas de service account no navegador.

No Firebase Console, configure:

1. **Authentication → Sign-in method → Anonymous**: ativar autenticação anônima (obrigatório para entrada automática).
2. **Realtime Database**: criar o banco e publicar `database.rules.json`.
3. **Cloud Firestore**: criar o banco e publicar `firestore.rules` (usado para perfis).
4. Verificar limites, região e custos do plano Firebase.

Para publicar as regras com a Firebase CLI:

```bash
npm install -g firebase-tools
firebase login
firebase use rolox-8e385
firebase deploy --only database,firestore:rules
```

O repositório inclui workflow do GitHub Pages. Em **Settings → Pages**, escolha **GitHub Actions** como fonte. Cada push na branch `main` gera uma nova publicação.

## Rodar localmente

Requer Node.js 20 ou superior.

```bash
npm install
npm run dev
```

## Limites honestos

Esta versão compartilha uma única sala pública Baseplace via Firebase; ainda não cria instâncias separadas nem tem servidor de jogo autoritativo. A sincronização de posições é básica e não inclui interpolação robusta, colisão avançada, anti-cheat, proteção contra spam ou moderação completa. Antes de divulgar em grande escala, é necessário reforçar as regras, limitar mensagens e implementar moderação e validação no backend.
