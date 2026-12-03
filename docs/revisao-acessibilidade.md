# Revisão de acessibilidade do frontend

Revisão dos itens F-3 e F-4 da [documentação de design](https://github.com/muliroZ/StarlightTimer/blob/dev-docs/docs/04-frontend-design-system.md), vinculada à [issue #98](https://github.com/muliroZ/StarlightTimer/issues/98).

## Contraste

A referência usada foi 4,5:1 para o texto, conforme o [critério 1.4.3 da WCAG](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). A revisão usou Chromium em 1440 × 900, axe-core e amostragem do fundo renderizado nas regiões de texto. A amostragem considera o fundo sob os gradientes, as superfícies translúcidas e a opacidade herdada. Controles desativados ficaram fora da medição.

As medições da tabela foram feitas com as correções do [PR #148](https://github.com/muliroZ/StarlightTimer/pull/148). Os tokens de texto secundário e rótulos agora usam opacidades de 0,82 e 0,75. O tema tem uma cor de fundo escura de base, e os estados de sessão abandonada e insígnia apagada aplicam a opacidade reduzida aos ícones. O texto desses estados mantém o contraste dos tokens.

| Tela ou estado | Menor contraste amostrado |
| --- | --- |
| Cadastro | 8,54:1 |
| Login | 8,52:1 |
| Timer em espera e em ciclo ativo | 6,91:1 |
| Star Log | 6,43:1 |
| Anotações | 6,75:1 |
| Perfil | 5,35:1 |
| Edição de perfil | 5,51:1 |
| Configurações | 6,96:1 |
| Constelações | 6,81:1 |
| Amigos | 6,76:1 |
| Perfil de amigo | 6,76:1 |

Foram examinadas 746 regiões de texto. O axe-core não apontou violações de contraste nesses estados e sinalizou nove elementos do Perfil para inspeção complementar, cobertos pela amostragem. Antes dos ajustes, o rótulo `Tonight` do Timer mediu 3,27:1.

## Teclado e movimento

1. No login, alcance e preencha e-mail e senha com Tab e envie com Enter. Verifique o contorno de foco nos campos e no botão.
2. No Timer, use Tab e Enter em `Ignite`, `Pause`, `Resume` e `Reset`. Confirme o reset pelo teclado. Verifique se o foco acompanha o controle disponível depois da ação.
3. Navegue até Perfil pelo menu com Tab e Enter. Abra `Editar perfil` e confira o foco no campo de nome. Salve ou cancele pelo teclado e confira o retorno ao botão de edição.
4. Compare o Timer e uma constelação perfeita com `prefers-reduced-motion` em `no-preference` e `reduce`. No segundo modo, o halo, o pulso e o brilho contínuo devem deixar de animar. Para conferir as animações em execução use `document.getAnimations()` e verifique `effect.getTiming().iterations`.

Os fluxos de teclado foram concluídos com contorno de 2 px nos controles verificados. Em movimento reduzido, as três animações contínuas foram desativadas no Chromium.

## Bugs registrados no M3

- [#144](https://github.com/muliroZ/StarlightTimer/issues/144) — foco após comandos do Timer.
- [#145](https://github.com/muliroZ/StarlightTimer/issues/145) — foco ao abrir e fechar a edição do perfil.
- [#146](https://github.com/muliroZ/StarlightTimer/issues/146) — contraste dos rótulos no tema escuro.
