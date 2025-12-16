# Ambev Variable Dashboard (Vite + React + TypeScript)

Este frontend foi inicializado com Vite e recebeu a integração completa do design da pasta `project` (layout Figma) seguindo fielmente estilos, fontes e componentes sem uso de Tailwind.

## Estrutura Principal

- `project/` contém todos os componentes de UI (Login, Dashboard, Sidebar, ThemeToggle e páginas) usando CSS Modules.
- `src/App.tsx` apenas faz o bridge para `project/App.tsx`.
- `src/config/brand.ts` centraliza paths das logos e famílias de fonte.
- `src/styles/fonts.css` declara as fontes personalizadas.
- `src/index.css` aplica reset leve e suporte a tema claro/escuro usado pelos módulos.

## Fontes
Coloque os arquivos TTF em `public/fonts/` com estes nomes:

```
public/fonts/AmbevCurva-Regular.ttf
public/fonts/AmbevCurvaRC-Regular.ttf
```

Se precisar adicionar pesos diferentes:
```css
@font-face {
  font-family: 'AmbevCurva';
  src: url('/fonts/AmbevCurva-Bold.ttf') format('truetype');
  font-weight: 700;
  font-style: normal;
  font-display: swap;
}
```

## Logos / Imagens
Coloque as imagens em `public/images/`:
```
public/images/ambev-logo-blue.png
public/images/ambev-logo-white.png
```
Edite `src/config/brand.ts` se mudar nomes ou adicionar variações.

## Tema Escuro
O toggle adiciona a classe `dark` na raiz (`document.documentElement`). CSS Modules usam `:global(.dark)` para variações de cor sem Tailwind.

## Scripts
```bash
npm run dev        # modo desenvolvimento
npm run build      # build produção
npm run preview    # servir build
```

## Ajustes Futuramente
- Substituir dados mock em páginas por integração real via API.
- Adicionar roteamento (React Router) se quiser URLs distintas em vez de estado interno.
- Criar testes de componentes (Vitest + Testing Library) para garantir estabilidade.

## Convenções de Componentes
- Cada componente possui seu `.module.css` dedicado mantendo isolamento.
- Ícones vêm de `lucide-react`; importe apenas os necessários para reduzir bundle.

## Importação de Novas Variáveis de Design
Atualize ou expanda `brand.ts` para novas cores ou imagens e referencie nos componentes. Evita "magic strings" espalhadas.

## Sem Tailwind
O arquivo `ImageWithFallback.tsx` foi limpo de classes utilitárias e usa estilos inline mínimos para não introduzir dependências desnecessárias.

## Licenças / Atribuições
Verifique `project/Attributions.md` para quaisquer créditos adicionais de ícones ou assets.

---
Se precisar adicionar navegação com URL, internacionalização ou testes, descreva o próximo passo que eu preparo o scaffold.
