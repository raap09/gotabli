## Bug

O modal "Nova Reserva" reabre sozinho ao sair da Agenda e voltar.

## Causa raiz

O estado que dispara a abertura está no `NewReservationContext` (global), como um contador `openSignal` que incrementa a cada clique em "Nova Reserva" no `AdminTopbar`.

O `ManualReservationForm` (montado dentro da Agenda) escuta esse contador via:

```ts
useEffect(() => {
  if (openSignal && openSignal > 0) setOpen(true);
}, [openSignal]);
```

Fluxo do bug:
1. Usuário clica "Nova Reserva" → `openSignal` vira `1` (global, persiste).
2. Usuário fecha o modal (estado local `open=false`, mas `openSignal` continua `1`).
3. Usuário navega para outra tela → `ManualReservationForm` desmonta.
4. Usuário volta para a Agenda → `ManualReservationForm` remonta, `useEffect` roda com `openSignal=1` e reabre o modal sem ação do usuário.

## Correção

No `ManualReservationForm`, comparar `openSignal` com o valor visto na montagem usando `useRef`. Só abrir quando o sinal **mudar** após a montagem, não quando já estiver > 0 no mount inicial.

```tsx
const lastSignalRef = useRef(openSignal ?? 0);
useEffect(() => {
  if (openSignal !== undefined && openSignal !== lastSignalRef.current) {
    lastSignalRef.current = openSignal;
    setOpen(true);
  }
}, [openSignal]);
```

Isso preserva o gatilho externo (clique no topbar continua abrindo o modal normalmente) e elimina a reabertura espúria após remontagem.

## Arquivo alterado

- `src/components/ManualReservationForm.tsx` — substituir o `useEffect` do `openSignal` pela versão com `useRef`.

## Escopo negativo respeitado

- Sem mudanças no `NewReservationContext`, no `AdminTopbar`, na navegação ou em outros modais.
- Lógica interna do formulário de reserva inalterada.

## Critérios de aceite

- Abrir, fechar, sair da Agenda e voltar → modal não reabre.
- Abrir, fechar, permanecer na Agenda → modal não reabre.
- Clicar em "Nova Reserva" no topbar → modal continua abrindo normalmente.
