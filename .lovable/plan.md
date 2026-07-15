## Escopo

Nova seção "QR Code de Reservas" no painel admin, permitindo gerar, baixar e imprimir o QR code que aponta para a página pública de reservas do restaurante (`https://<domain>/r/<slug>`). Geração 100% client-side, sem backend.

## Arquivos

**Novo** `src/components/admin/ReservationQRCode.tsx`
- Recebe `restaurant` (slug + nome).
- Monta `publicUrl = ${window.location.origin}/r/${slug}` (recalcula quando `slug` muda).
- Renderiza `<QRCodeSVG>` de `qrcode.react` (level `H`, `includeMargin`, ~256px) em card destacado.
- Abaixo: URL em fonte mono truncada + botão "Copiar link" (usa `navigator.clipboard.writeText` + toast).
- Três botões:
  - **Baixar PNG**: renderiza `<QRCodeCanvas size=1024 level="H" includeMargin bgColor="#fff" fgColor="#000">` em canvas oculto (via ref) e faz download via `canvas.toDataURL('image/png')` → `<a download="qr-<slug>.png">`.
  - **Baixar SVG**: serializa o `<svg>` gerado por `QRCodeSVG` (via ref) com `XMLSerializer` → `Blob('image/svg+xml')` → download `qr-<slug>.svg`.
  - **Versão para impressão**: abre `window.open('', '_blank')`, escreve HTML A6/A5 com CSS `@page`, cabeçalho "GoTabli", nome do restaurante, QR SVG (inline, level H, margem grande), texto "Reserve sua mesa — aponte a câmera para o código", tipografia Playfair (headline) + DM Sans (body), preto sobre branco, dispara `window.print()` on load. Nada colorido.

**Editado** `src/pages/RestaurantSettings.tsx`
- Adicionar componente dentro da tab "Estabelecimento", em card próprio no fim da tab (título "QR Code de Reservas"), passando `restaurant`.

**Editado** `package.json` (dependência)
- Adicionar `qrcode.react` (fornece `QRCodeSVG` e `QRCodeCanvas`, ~4kb, sem deps nativas).

## Detalhes técnicos

- Level `H` (~30% correção) em todas as instâncias, incluindo download e impressão.
- PNG 1024x1024 com `includeMargin` (quiet zone) e fundo branco explícito.
- SVG usa `QRCodeSVG` já montado no DOM (ref) — vetorial, escalável para gráfica.
- URL sempre absoluta via `window.location.origin`; recalcula quando `slug` muda (o próprio state do restaurante é a fonte).
- Sem backend, sem migrações, sem alteração de rotas.
- Estilo do card: `bg-card`, `border`, `rounded-lg`, `p-6`, coerente com o restante do Settings. Botões `variant="outline"` exceto o primário "Versão para impressão".

## Fora de escopo

- Nenhuma rota nova, nenhuma tabela nova, nenhuma edge function.
- Nenhuma alteração no fluxo de reservas em si.