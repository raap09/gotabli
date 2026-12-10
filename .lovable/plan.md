# Plano — Ajustes de texto para posicionamento B2B

Escopo: apenas texto, metadados e um ícone. Nenhuma lógica, rota, componente novo ou estilo muda.

## Arquivos que vão mudar (4)

### 1. `index.html`

- Linha 5: remover o comentário `<!-- TODO: Set the document title to the name of your application -->`.
- Linha 6 (`<title>`): `GoTabli | Plataforma de Reservas para Restaurantes e Bares` → `GoTabli | Gestão de mesas e reservas para restaurantes e bares`.
- Linhas 22-23: remover o comentário `<!-- TODO: Update og:title to match your application name -->`.
- `og:title`: mesmo texto novo do título.
- `twitter:title`: mesmo texto novo do título.

Não muda: `description`, `og:description`, `og:image`, `twitter:image`, `twitter:site`, favicon, fontes, `lang`.

### 2. `src/components/Footer.tsx`

- Linha 14 (texto da marca): `Plataforma de gestão de reservas para bares e restaurantes.` → `Gestão inteligente de mesas e reservas para restaurantes e bares.`
- Linha 29 (título da coluna): `Marketplace` → `Para clientes`. O comentário de seção acima dele (`{/* Marketplace */}`) passa a `{/* Para clientes */}`.
- Não muda: os dois links (`/restaurants`, `/my-reservations`), a coluna `Para estabelecimentos`, a linha inferior, o link do Instagram.

### 3. `src/pages/Index.tsx` — seção "A diferença"

- Linha 405 (4ª linha da comparação): `left: "Nada além disso —"` → `left: "Nada além disso"`.
- Não muda: as outras 3 linhas, o texto da direita, o título da seção, a animação.

### 4. `src/pages/Login.tsx`

- Linha 11: remover `import { UtensilsCrossed } from "lucide-react";` (fica sem uso) e adicionar `import gotabliLogo from "@/assets/gotabli-logo.png";`.
- Linhas 48-51: trocar o bloco do ícone pelo logo, mantendo o espaçamento atual (`mx-auto mb-2`):

```tsx
// antes
<div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
  <UtensilsCrossed className="h-6 w-6 text-primary" />
</div>

// depois
<img src={gotabliLogo} alt="GoTabli" className="mx-auto mb-2 h-10 w-auto" />
```

`h-10` = 40px de altura, como pedido. O logo tem 512x512 e fundo branco sólido, então o círculo com fundo tingido (`bg-primary/10`) sai junto — manter o círculo deixaria um quadrado branco dentro dele. Se preferir o círculo de volta, é um ajuste de uma linha.

Não muda: `CardTitle` "Entrar", `CardDescription`, o formulário, o botão do Google, os links.

## Não tocar

`Navbar`, `Signup.tsx`, `ResetPassword.tsx`, `ForgotPassword.tsx`, `RestaurantPublic.tsx`, qualquer página `/r/*`, `/abrasel`, `/admin`, rotas em `App.tsx`.

## Verificação

1. Build sem erros (log de build).
2. Captura no navegador da tela de login: logo a 40px, sem quadrado branco, espaçamento igual.
3. Rodapé da home: texto da marca e "Para clientes".
4. `Index.tsx`: 4ª linha sem o travessão.
