const form = document.querySelector('form')
const dialog = document.querySelector('dialog')
const $ = id => document.getElementById(id)
const { other, destination } = form.elements
const config = await fetch('/api/config').then(r => r.json())
for (const name of config.destinations) destination.add(new Option(name, name))
const result = new URLSearchParams(location.search).get('checkout')
$('status').textContent = result === 'return' ? 'Has vuelto de Stripe. El servidor verifica el resultado mediante webhook.'
  : result === 'cancel' ? 'Has cancelado el proceso de pago.' : ''

form.oninput = () => {
  other.disabled = $('custom').hidden = form.elements.amount.value !== 'other'
  other.setCustomValidity('')
}

let donation
form.onsubmit = event => {
  event.preventDefault()
  const { amount, frequency, first, last, email } = Object.fromEntries(new FormData(form))
  const cents = Math.round(Number(other.disabled ? amount : other.value.replace(',', '.')) * 100)
  if (cents < 100 || cents > 1000000) {
    other.setCustomValidity('Introduce entre 1 y 10.000 euros.')
    return other.reportValidity()
  }
  donation = { destination: destination.value, frequency, cents, first: first.trim(), last: last.trim(), email: email.trim() }
  const total = (cents / 100).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' })
  $('details').textContent = [donation.destination, total + (frequency === 'monthly' ? ' al mes' : ' · Pago único'), first + ' ' + last, email].join('\n')
  $('pay').disabled = !config.ready
  $('error').textContent = config.ready ? '' : 'Faltan las claves de prueba de Stripe en el servidor.'
  dialog.showModal()
}
$('edit').onclick = () => dialog.close()
$('pay').onclick = async () => {
  $('pay').disabled = $('edit').disabled = true
  dialog.oncancel = e => e.preventDefault()
  try {
    const response = await fetch('/api/checkout', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(donation)
    })
    if (!response.ok) throw Error(response.status)
    location.assign((await response.json()).url)
  } catch (error) {
    $('error').textContent = error.message === '400' ? 'Revisa el nombre, los apellidos y el correo.' : 'No se pudo abrir Stripe. Vuelve a intentarlo.'
    $('pay').disabled = $('edit').disabled = false
    dialog.oncancel = null
  }
}
