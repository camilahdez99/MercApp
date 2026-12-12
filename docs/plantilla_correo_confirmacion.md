# Plantilla de correo — Confirmación por código (MercApp)

Para que al registrarse llegue un **código de 8 dígitos** (y no un enlace), hay que editar la
plantilla de correo de Supabase.

> **Requisito:** las plantillas solo se pueden editar con un SMTP propio configurado
> (Authentication → Emails → **Set up SMTP**). Sin él, el campo aparece bloqueado y se envía
> la plantilla por defecto, que trae un enlace y no un código.

## Dónde
Dashboard de Supabase → **Authentication** → **Emails** (o **Email Templates**) → pestaña
**"Confirm signup"**.
- **Subject (asunto):** `Tu código de MercApp`
- **Message body (HTML):** pega el bloque de abajo (reemplaza todo lo que haya).
- **Save**.

> La variable clave es `{{ .Token }}`: es el código de 8 dígitos. El código vence a los 60 min
> (ajuste "Email OTP expiration" = 3600 s).

## Asunto
```
Tu código de MercApp
```

## Cuerpo (HTML)
```html
<div style="font-family: -apple-system, Segoe UI, Roboto, Arial, sans-serif; max-width: 420px; margin: 0 auto; padding: 24px; color: #1A1A1A;">
  <h1 style="color: #1E8E4F; font-size: 22px; margin: 0 0 4px;">MercApp</h1>
  <p style="color: #6B7280; font-size: 14px; margin: 0 0 24px;">Haz tu mercado más barato</p>

  <p style="font-size: 15px; margin: 0 0 12px;">Tu código de confirmación es:</p>

  <div style="background: #E6F4EC; color: #0F5C30; font-size: 32px; font-weight: 700; letter-spacing: 8px; text-align: center; padding: 16px; border-radius: 16px; margin: 0 0 20px;">
    {{ .Token }}
  </div>

  <p style="font-size: 14px; color: #6B7280; margin: 0 0 4px;">
    Escríbelo en la app para activar tu cuenta. Vence en 60 minutos.
  </p>
  <p style="font-size: 13px; color: #6B7280; margin: 16px 0 0;">
    Si no te registraste en MercApp, ignora este correo.
  </p>
</div>
```

## Nota
El SMTP de prueba de Supabase tiene un límite bajo de correos por hora. Para muchas pruebas o para
producción, configurar un SMTP propio (SendGrid, Resend, etc.) en **Authentication → SMTP Settings**.
