import express from 'express'
import Stripe from 'stripe'
import validator from 'validator'
import { fileURLToPath } from 'node:url'

const destinations = ['Fondo general', 'Actividades comunitarias', 'Ayuda social']
const port = Number(process.env.PORT || 3000)
const publicUrl = process.env.APP_URL
const origin = publicUrl ? new URL(publicUrl).origin : `http://127.0.0.1:${port}`
if (publicUrl && !origin.startsWith('https://')) throw Error('APP_URL debe usar HTTPS')

export function session(body = {}) {
  const { destination, frequency, cents, first, last, email } = body
  const name = value => typeof value === 'string' && /^[\p{L}][\p{L}\p{M} ’'.-]{0,79}$/u.test(value)
  if (!destinations.includes(destination) || !['once','monthly'].includes(frequency)
    || !Number.isInteger(cents) || cents < 100 || cents > 1000000
    || !name(first) || !name(last) || typeof email !== 'string' || !validator.isEmail(email)) return null

  const monthly = frequency === 'monthly'
  const metadata = { destination, first, last }
  return {
    mode: monthly ? 'subscription' : 'payment',
    customer_email: email,
    metadata,
    ...(monthly ? { subscription_data: { metadata } } : { payment_intent_data: { metadata } }),
    line_items: [{
      quantity: 1,
      price_data: {
        currency: 'eur', unit_amount: cents,
        product_data: { name: 'En Vivo Valencia · ' + destination },
        ...(monthly && { recurring: { interval: 'month' } })
      }
    }],
    success_url: origin + '/?checkout=return',
    cancel_url: origin + '/?checkout=cancel'
  }
}

export function createApp(key, secret, report = console.log) {
  if (key && !/^(sk|rk|rkcs)_test_\w+$/.test(key)) throw Error('Solo se admiten claves de prueba')
  const stripe = key && secret?.startsWith('whsec_') ? new Stripe(key) : null
  const app = express()
  app.use(express.static(fileURLToPath(new URL('../frontend/', import.meta.url))))
  app.get('/api/config', (_, res) => res.json({ destinations, ready: !!stripe }))

  app.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => {
    if (!stripe) return res.sendStatus(503)
    let event
    try {
      event = stripe.webhooks.constructEvent(req.body, req.get('stripe-signature'), secret)
    } catch {
      return res.sendStatus(400)
    }
    if (event.livemode !== false) return res.sendStatus(400)
    const object = event.data.object
    const results = {
      'checkout.session.completed': object.payment_status === 'paid' ? 'pagada' : 'pendiente',
      'checkout.session.async_payment_succeeded': 'pagada',
      'checkout.session.async_payment_failed': 'fallida',
      'invoice.paid': 'factura pagada',
      'invoice.payment_failed': 'cobro fallido'
    }
    if (results[event.type]) report(event.id, object.id, results[event.type])
    res.sendStatus(200)
  })

  app.post('/api/checkout', express.json({ limit: '8kb' }), async (req, res) => {
    const params = session(req.body)
    if (!params) return res.sendStatus(400)
    if (!stripe) return res.sendStatus(503)
    try {
      const checkout = await stripe.checkout.sessions.create(params)
      if (checkout.livemode || !checkout.url) return res.sendStatus(502)
      res.json({ url: checkout.url })
    } catch {
      res.sendStatus(502)
    }
  })
  app.use((err, req, res, next) => res.sendStatus(err.status || 500))
  return app
}

if (import.meta.main) {
  createApp(process.env.STRIPE_SECRET_KEY, process.env.STRIPE_WEBHOOK_SECRET)
    .listen(port, publicUrl ? '0.0.0.0' : '127.0.0.1', () => console.log(origin))
}
