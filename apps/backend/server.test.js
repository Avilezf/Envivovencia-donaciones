import test from 'node:test'
import assert from 'node:assert/strict'
import Stripe from 'stripe'
import {createApp, session} from './server.js'

const data = {destination:'Fondo general', frequency:'once', cents:2500, first:'Ana', last:'Díaz', email:'a@example.org'}
test('Checkout puntual y mensual', () => {
  assert.equal(session(data).mode,'payment')
  const monthly = session({...data, frequency:'monthly'})
  assert.equal(monthly.mode,'subscription')
  assert.equal(monthly.line_items[0].price_data.recurring.interval,'month')
  assert.equal(monthly.line_items[0].price_data.unit_amount,2500)
})
test('datos inválidos y clave real', () => {
  for (const change of [{cents:0},{cents:101.5},{cents:1000001},{email:'x'},{last:''},{first:'12'},{destination:'x'},{frequency:'year'}])
    assert.equal(session({...data,...change}),null)
  assert.throws(() => createApp('sk_live_fake'))
})
test('webhook firmado, firma incorrecta y evento de producción', async t => {
  const secret = 'whsec_fake'
  const logs = []
  const server = createApp('sk_test_fake',secret,(...args)=>logs.push(args)).listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await new Promise((resolve,reject)=>server.once('listening',resolve).once('error',reject))
  async function send(livemode, signingKey) {
    const payload = JSON.stringify({id:'evt',livemode,type:'checkout.session.completed',data:{object:{id:'cs',payment_status:'paid'}}})
    const signature = Stripe.webhooks.generateTestHeaderString({payload,secret:signingKey})
    return (await fetch('http://127.0.0.1:'+server.address().port+'/webhook',{
      method:'POST',body:payload,headers:{'content-type':'application/json','stripe-signature':signature}
    })).status
  }
  assert.equal(await send(false,secret),200)
  assert.equal(await send(false,'wrong'),400)
  assert.equal(await send(true,secret),400)
  assert.deepEqual(logs,[['evt','cs','pagada']])
})
