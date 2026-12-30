# Locadora — desenho

Situação: aprovado pelo usuário em 2026-12-30.

## Intenção
Uma sala LOCADORA onde se escolhe um jogo na estante e se baixa por um link, e um jeito simples de o dono do
site cuidar desses links.

**Não faz parte:** guardar os arquivos dos jogos, contas de usuário, baixar dentro do site.
**Seria fracasso:** qualquer visitante conseguir pôr links, ou precisar publicar o site para trocar um link.

## Abordagens
| | Prós | Contras |
| --- | --- | --- |
| **A. Lista única com painel protegido por senha (escolhida)** | muda na hora, de qualquer computador | exige guardar uma senha |
| B. Arquivo de lista no projeto | mais simples | cada mudança exige publicar |
| C. Uma lista por sala | sem senha | qualquer visitante põe links; some com a sala |

## Como funciona
- **Área** `locadora`: porta no saguão, estantes com as capas dos primeiros jogos, balcão com computador.
- **Estante + E:** janela com capa, nome, plataforma, tamanho e descrição, busca e filtro. "Baixar" mostra o site de
  destino e abre em outra aba. Vale também no celular.
- **Computador do balcão + E:** pede a senha; adiciona, edita, ordena, esconde e apaga; testa o link; exporta e importa.
- **Servidor:** um Durable Object único (`Acervo`), separado das salas. A senha é o segredo `LOCADORA_SENHA`
  (mínimo de 10 caracteres; sem ela o painel fica desligado).

## Decisões minhas
- Só links `https://`, sem usuário e senha no endereço.
- 5 senhas erradas em 15 minutos bloqueiam aquela rede por 15 minutos. A entrada vale 8 horas e cai se a senha mudar.
- A capa vem de um link (pedido do usuário; antes era um arquivo). O servidor busca a imagem, o navegador do painel a
  reduz e o servidor guarda a cópia: a política de segurança do site não
  aceita imagens de fora, e assim o site da capa não fica sabendo quem visita. Sem capa, o site desenha uma.
- Até 300 jogos. A lista começa com jogos livres, apontando para as páginas oficiais.
