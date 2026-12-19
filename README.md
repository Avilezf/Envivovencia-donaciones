# En Vivo Valencia · Donaciones

POC local con npm workspaces. Express sirve apps/frontend (HTML, CSS y JS) y apps/backend gestiona Checkout y los webhooks. Sin almacenamiento, cuentas de usuario ni certificados.

## Arranque

Usa Node 24.2 o posterior y npm desde la raíz.

```sh
npm ci
cp .env.example .env
npm test
npm start
```

Abre http://127.0.0.1:3000. Sin claves puedes revisar y editar el resumen. El pago permanece deshabilitado. Los destinos son ejemplos configurables en server.js. El importe permitido va de 1 a 10.000 EUR con dos decimales como máximo.

## Prueba con Stripe

1. Crea un [sandbox de Stripe](https://docs.stripe.com/sandboxes). En .env asigna STRIPE_SECRET_KEY a una clave restringida rk_test_ con permisos de creación de sesiones de Checkout o una rkcs_test_ temporal o una sk_test_ del sandbox. Nunca uses datos reales.
2. Instala [Stripe CLI](https://docs.stripe.com/stripe-cli), ejecuta `stripe login -p envivo` y selecciona el mismo sandbox. En otra terminal deja activo el reenvío.

```sh
stripe listen -p envivo --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,invoice.paid,invoice.payment_failed --forward-to http://127.0.0.1:3000/webhook
```

3. Copia el secreto whsec_ que muestra listen en STRIPE_WEBHOOK_SECRET y reinicia npm start. Mantén ambos valores solo en .env.
4. Prueba una donación puntual y otra mensual con la [tarjeta de prueba](https://docs.stripe.com/testing) 4242 4242 4242 4242, fecha futura y CVC 123. Comprueba la suscripción en el sandbox y el resultado del webhook en la terminal de Node.

La vuelta del navegador no acredita el pago. El servidor verifica la firma sobre el cuerpo original y rechaza eventos reales. Solo registra identificadores y estado en consola. Stripe puede reenviar eventos y una suscripción puede generar eventos tanto de Checkout como de factura. No uses las líneas del registro para sumar donaciones. Usa un sandbox dedicado para evitar mezclar facturas de otros proyectos.

npm test verifica parámetros de Checkout, validación y eventos firmados localmente sin contactar con Stripe.

## Despliegue de prueba

Usa un servicio web Node.js 24.2+ con HTTPS, desde la raíz del repositorio. Instala con `npm ci` y arranca con `npm start`. El mismo proceso sirve el frontend y la API. GitHub Pages por sí solo no ejecuta el backend.

- Configura APP_URL con el origen público HTTPS sin ruta. Esto activa la escucha en todas las interfaces y las URL de retorno de Checkout. El puerto se toma de PORT (por defecto 3000).
- Guarda STRIPE_SECRET_KEY del sandbox en los secretos del alojamiento.
- Registra en el sandbox el endpoint público `https://tu-dominio/webhook` con los mismos cinco eventos del comando local. Usa el secreto de ese endpoint como STRIPE_WEBHOOK_SECRET en el alojamiento, separado del secreto local de Stripe CLI.
- Reinicia y comprueba que `/api/config` devuelve ready=true. Prueba ambas modalidades y verifica los eventos en los registros del servidor.

Mantén el acceso limitado a quienes prueben la POC y usa datos ficticios. El sandbox temporal debe reclamarse o sustituirse antes de que caduque.

## AWS Amplify Hosting

Conecta la rama main desde GitHub y usa la plataforma WEB_COMPUTE con la raíz del repositorio y amplify.yml. La compilación genera .amplify-hosting con los archivos estáticos y un servidor Node 24 para /api/* y /webhook.

1. Crea un secreto JSON en AWS Secrets Manager con los campos STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET del sandbox. Para obtener el segundo registra https://<dominio-de-la-rama>/webhook en Stripe.
2. Asigna a la rama un rol de ejecución de Amplify Compute con secretsmanager:GetSecretValue limitado al ARN del secreto. Usa la clave administrada predeterminada de Secrets Manager.
3. Configura solo APP_URL (origen HTTPS de la rama) y STRIPE_SECRET_ARN (ARN completo) como variables de compilación. No pegues claves Stripe en el repositorio ni en el frontend.
4. Despliega y comprueba /api/config y ambos pagos. Tras rotar las claves reinicia el despliegue para renovar los procesos.
