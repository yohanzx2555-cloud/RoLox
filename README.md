# RoLox

RoLox é um protótipo de mundo social 3D que combina a experiência de avatar, exploração e chat de um jogo social com construção em blocos. O foco inicial é **uma única experiência: Baseplace**.

## O que já está no projeto

- Mundo 3D em primeira pessoa com cenário de blocos.
- Personagem estilo bloco, movimento WASD, pulo e câmera com mouse.
- Hotbar com cinco materiais; quebrar e colocar blocos no mundo.
- Firebase Authentication com e-mail e senha.
- Perfil persistente no Cloud Firestore e escolha de cor do avatar.
- Chat da Baseplace em tempo real com Firebase Realtime Database.
- Presença e posição de jogadores em tempo real.
- Regras iniciais para Realtime Database e Firestore.

## Rodar localmente

Requer Node.js 20 ou superior.

```bash
npm install
npm run dev
```

Abra o endereço local informado pelo Vite.

## Configurar Firebase

O projeto já contém a configuração web fornecida para o projeto Firebase `rolox-8e385`. A configuração web é pública por natureza; **ela não substitui regras de segurança**. Não coloque chaves privadas de service account no frontend.

No Firebase Console:

1. Ative **Authentication → Sign-in method → Email/Password**.
2. Crie o banco **Cloud Firestore** em modo de produção e publique `firestore.rules`.
3. Crie o **Realtime Database** e publique `database.rules.json`.
4. Selecione a região adequada ao seu público e verifique os limites/custos do plano Firebase.

Você também pode publicar regras pela Firebase CLI, após autenticar e selecionar o projeto:

```bash
npm install -g firebase-tools
firebase login
firebase use rolox-8e385
firebase deploy --only database,firestore:rules
```

## Limites importantes deste protótipo

- Existe apenas a Baseplace; não há criação de experiências nem catálogo de jogos.
- Os blocos compartilhados usam o Realtime Database, mas ainda não há autoridade de servidor, validação física anti-cheat, rate limiting robusto ou moderação avançada.
- A posição e presença são sincronizadas, mas a interpolação visual e o sistema de colisão são básicos.
- O chat deve receber moderação, bloqueio de usuários e proteção contra spam antes de uma abertura pública.
- Para um lançamento com muitos jogadores, mova a simulação e validação de construção para um backend confiável e modele os dados por salas/instâncias.

## Build

```bash
npm run build
npm run preview
```
