# ReadTube

Extensão para o Microsoft Edge que transforma o YouTube em leitura. As imagens somem, a transcrição entra no lugar do vídeo e a página fica parecida com um editor de código.

As recomendações, os canais e a busca continuam sendo os da sua conta, com os títulos originais.

Versão atual: 0.22.

## Os dois modos

- **Leitura:** o YouTube vira texto. É o modo que abre quando você liga a extensão.
- **Vídeo:** o YouTube fica como é, com um botão **Transcrição** ao lado de Curtir e Compartilhar. Ele abre o texto num painel ao lado do vídeo, com busca, botão de copiar e o minuto de cada parágrafo.

Nos dois modos, clicar no minuto leva o vídeo até aquele ponto.

## O que o modo Leitura faz

- **Sem imagens:** esconde thumbnails, avatares, banners, prévias e anúncios das listas.
- **Vídeo vira texto:** mostra título, canal, transcrição em parágrafos e descrição, com linhas numeradas. O vídeo fica parado e sem som.
- **Listas como código:** cada vídeo ocupa uma linha, com canal, data e duração como comentário.
- **Perguntar:** abre o chat do próprio YouTube num painel à direita.
- **Ver o vídeo:** o botão ▶ mostra o player só naquele vídeo.
- **Shorts:** abrem na tela normal de vídeo.
- **Aparência:** tema escuro ou claro, e texto limpo ou no formato de código. Você troca os dois na barra de baixo.
- **Aba do navegador:** mostra o nome ReadTube e um ícone de página.

## Como instalar

A extensão não está na loja do Edge. Ela é carregada a partir da pasta:

1. Baixe este repositório em **Code > Download ZIP** e extraia.
2. Abra `edge://extensions` e ligue o **Modo de desenvolvedor**.
3. Clique em **Carregar sem pacote** e escolha a pasta `extensao`.
4. Fixe o ReadTube na barra do navegador.

Não apague nem mova a pasta depois: o Edge lê os arquivos dela.

Para atualizar, substitua os arquivos da pasta e clique em recarregar, em `edge://extensions`.

## Como usar

A extensão começa **desligada** sempre que o Edge abre, e o ícone mostra `OFF`.

- **Para ligar:** clique no ícone. Ela entra no modo Leitura.
- **Para trocar de modo ou desligar:** com ela ligada, clique no ícone e escolha **Leitura**, **Vídeo** ou **Desligar**.

As abas do YouTube recarregam sozinhas a cada troca. No modo Vídeo, o ícone mostra `VID`.

No modo Leitura:

| Para | Faça |
|---|---|
| Ler um vídeo | Clique na linha dele |
| Fazer perguntas sobre o vídeo | **Perguntar**, no alto à direita |
| Abrir ou fechar o vídeo | **Ctrl+Espaço**, ou **▶ Ver o vídeo**, no alto à direita |
| Trocar o tema | **Tema**, na barra de baixo |
| Alternar entre texto limpo e código | **Markdown** ou **TypeScript**, na barra de baixo |
| Ir para um ponto do vídeo | Clique no minuto, no começo do parágrafo |

## Limites

- Foi feita e testada no Edge, em computador, com o YouTube em português.
- Vídeos sem transcrição mostram só a descrição. A tela de Shorts não tem o botão Transcrição.
- O Perguntar é um recurso do YouTube: exige login e não aparece em todos os vídeos.
- O menu "..." de cada vídeo ("Não tenho interesse", por exemplo) não aparece nas listas do modo Leitura. Troque para o modo Vídeo para usá-lo.
- Ela depende da estrutura interna das páginas do YouTube. Quando o YouTube muda a tela, alguma parte pode deixar de funcionar até ser ajustada.
- Só a aparência muda: o endereço e o histórico do navegador continuam mostrando youtube.com.

## Privacidade

A extensão só roda em `www.youtube.com` e não envia dados para lugar nenhum. A única permissão pedida é `storage`, usada para guardar no navegador se ela está ligada, o modo, o tema e o formato do texto.

## Arquivos

| Arquivo | Função |
|---|---|
| `extensao/manifest.json` | Declaração da extensão (Manifest V3) |
| `extensao/fundo.js` | Liga pelo ícone e mostra o estado |
| `extensao/menu.html`, `menu.js` | Menu do ícone: Leitura, Vídeo e Desligar |
| `extensao/pagina.js` | Player, som, aba do navegador, transcrição e Shorts |
| `extensao/leitura.css` | Esconde imagens, player e anúncios |
| `extensao/ide.js`, `ide.css` | Moldura do editor e temas |
| `extensao/listas.js`, `listas.css` | Listas de vídeos como código |
| `extensao/arquivo.js`, `arquivo.css` | Vídeo aberto como arquivo |
| `extensao/perguntar.css` | Visual do painel Perguntar |
| `extensao/video.js`, `video.css` | Modo Vídeo: botão e painel da transcrição |
| `HISTORICO_CHAT_READTUBE.md` | Decisões, versões, problemas resolvidos e testes |

É JavaScript e CSS puros, sem dependências e sem etapa de compilação.

## Aviso

Projeto pessoal, sem vínculo com o YouTube ou o Google.
